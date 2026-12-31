// Adapted for ESE Android from CoCo Music 590fd44 (GPL-3.0-only), 2026-12-31.
import type { CatalogTrack, CollectionDetail, SearchResult, SearchType } from '../types';

import { validId } from '../ids';
import { auth, QQError, qqLegacy, qqRequest } from './client';
import { https, mapAlbum, mapArtist, mapPlaylistBasic, mapTrack, num, record, rows, SOURCE, text, type Raw } from './mappers';

/* ───────── Discovery ───────── */

async function chartDetail(topId: number, offset: number, num_: number) {
  return qqRequest<Raw>('musicToplist.ToplistInfoServer', 'GetDetail', { topid: topId, offset, num: num_, period: '' });
}

async function desktopShelf() {
  if (!auth()) throw new QQError('请先登录 QQ 音乐账号', 401);
  const feed = await qqRequest('music.recommend.RecommendFeed', 'get_recommend_feed', {
    direction: 0, page: 1, v_cache: [], v_uniq: [], s_num: 0,
  }, { desktopFeed: true });
  const shelves = rows(feed.v_shelf).map(shelf => rows(shelf.v_niche).flatMap(niche => rows(niche.v_card)));
  return shelves.find(cards => cards.some(card => card.title === '每日30首' || (card.type === 700 && text(card.id) === '99'))) ?? [];
}

export async function personalFm() {
  if (!auth()) throw new QQError('请先登录 QQ 音乐账号', 401);
  const radio = await qqRequest('music.radioProxy.MbTrackRadioSvr', 'get_radio_track', { id: 99, firstplay: 0, num: 5 });
  return rows(radio.tracks).map(mapTrack).filter(track => validId(SOURCE, 'song', track.id));
}

export async function dailySongs() {
  const id = text((await desktopShelf()).find(card => card.title === '每日30首')?.id);
  if (!validId(SOURCE, 'playlist', id)) throw new QQError('QQ 音乐未返回「每日30首」歌单');
  const { tracks } = await playlistDetail(id, 0, 30);
  return { tracks: tracks.filter(track => validId(SOURCE, 'song', track.id)) };
}

/* ───────── Collections ───────── */

/** Charts have small numeric ids (< 1000); user playlists have large ones. */
const isChartId = (id: string) => Number(id) > 0 && Number(id) < 1000;

export async function playlistDetail(id: string, offset: number, limit: number): Promise<CollectionDetail> {
  if (isChartId(id)) {
    const data = await chartDetail(Number(id), offset, limit);
    const info = record(data.data);
    const songs = rows(data.songInfoList);
    const tracks = songs.map(mapTrack);
    const nextOffset = offset + songs.length;
    const total = num(info.totalNum) ?? nextOffset;
    return {
      info: {
        kind: 'playlist', id, source: SOURCE, name: text(info.title),
        cover: https(info.frontPicUrl ?? info.headPicUrl),
        description: text(info.intro).replace(/<br\s*\/?>/g, '\n') || undefined,
        owner: { name: 'QQ 音乐' },
        trackCount: total,
        playCount: num(info.listenNum),
        updatedAt: Date.parse(text(info.updateTime)) || undefined,
      },
      tracks, offset, nextOffset, hasMore: songs.length > 0 && nextOffset < total,
    };
  }
  const data = await qqRequest<Raw>('music.srfDissInfo.aiDissInfo', 'uniform_get_Dissinfo', {
    disstid: Number(id), userinfo: 1, tag: 1, orderlist: 1, song_begin: offset, song_num: limit, onlysonglist: 0, enc_host_uin: '',
  });
  const dir = record(data.dirinfo);
  if (!text(dir.id) && !text(dir.title)) throw new QQError('歌单不存在或未公开', 404);
  const songs = rows(data.songlist);
  const tracks = songs.map(mapTrack);
  const nextOffset = offset + songs.length;
  const total = num(data.total_song_num ?? dir.songnum) ?? nextOffset;
  const creator = record(dir.creator);
  return {
    info: {
      kind: 'playlist', id, source: SOURCE, name: text(dir.title),
      cover: https(dir.picurl),
      description: text(dir.desc).replace(/<br\s*\/?>/g, '\n') || undefined,
      owner: text(dir.host_nick ?? creator.nick) ? { name: text(dir.host_nick ?? creator.nick), avatar: https(dir.headurl ?? creator.headurl) } : undefined,
      tags: rows(dir.tag).map(tag => text(tag.name)).filter(Boolean),
      trackCount: total,
      playCount: num(dir.listennum),
      subscribedCount: num(dir.ordernum),
      createdAt: num(dir.ctime) ? Number(dir.ctime) * 1000 : undefined,
      updatedAt: num(dir.mtime) ? Number(dir.mtime) * 1000 : undefined,
    },
    tracks, offset, nextOffset, hasMore: songs.length > 0 && nextOffset < total,
  };
}

/* ───────── Search ───────── */

const SEARCH_TYPES: Record<SearchType, number> = { song: 0, artist: 1, album: 2, playlist: 3 };

async function smartbox(keyword: string) {
  const url = `https://c6.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?_=${Date.now()}&format=json&inCharset=utf-8&outCharset=utf-8&notice=0&platform=yqq.json&needNewCode=1&uin=0&g_tk=5381&is_xml=0&key=${encodeURIComponent(keyword)}`;
  return record((await qqLegacy<Raw>(url)).data);
}

/**
 * Full search through the desktop search service. When QQ withholds results
 * (it does for some networks without a login), fall back to the type-ahead
 * index for songs/albums/artists and the legacy playlist search, so search
 * still works, with fewer results and no paging beyond the first page.
 */
export async function search(keyword: string, type: SearchType, offset: number, limit: number): Promise<SearchResult> {
  const size = Math.min(limit, 30);
  const page = Math.floor(offset / size) + 1;
  const data = await qqRequest<Raw>('music.search.SearchCgiService', 'DoSearchForQQMusicDesktop', {
    grp: 1, num_per_page: size, page_num: page, query: keyword, search_type: SEARCH_TYPES[type], searchid: String(Date.now()),
  }).catch(() => ({} as Raw));
  const body = record(data.body);
  const meta = record(data.meta);
  const more = Number(meta.nextpage) > 0;
  const result = <T>(items: T[], fallbackTotal = 0) => {
    const total = Math.max(num(meta.sum) ?? 0, fallbackTotal, offset + items.length);
    return { items, total, hasMore: items.length > 0 && (more || offset + items.length < (num(meta.sum) ?? 0)) };
  };

  if (type === 'playlist') {
    const list = rows(record(body.songlist).list).map(item => mapPlaylistBasic(item));
    if (list.length || offset > 0) return { type, ...result(list) };
    const legacy = record((await qqLegacy<Raw>(`https://c.y.qq.com/soso/fcgi-bin/client_music_search_songlist?remoteplace=txt.yqq.playlist&searchid=${Date.now()}&page_no=${page - 1}&num_per_page=${size}&query=${encodeURIComponent(keyword)}&g_tk=5381&format=json&inCharset=utf8&outCharset=utf-8&notice=0&platform=yqq.json&needNewCode=0`)).data);
    const items = rows(legacy.list).map(item => ({ ...mapPlaylistBasic(item), cover: https(item.imgurl), creator: text(record(item.creator).name) || undefined }));
    const total = num(legacy.display_num ?? legacy.sum) ?? items.length;
    return { type, items, total, hasMore: offset + items.length < total };
  }
  if (type === 'artist') {
    const list = rows(record(body.singer).list).map(mapArtist);
    if (list.length || offset > 0) return { type, ...result(list) };
    const box = await smartbox(keyword);
    return { type, items: rows(record(box.singer).itemlist).map(item => ({ ...mapArtist({ ...item, singer_mid: item.mid, singer_name: item.name, singer_pic: item.pic }) })), total: num(record(box.singer).count) ?? 0, hasMore: false };
  }
  if (type === 'album') {
    const list = rows(record(body.album).list).map(item => mapAlbum({ ...item, albumMid: item.albumMID, albumName: item.albumName, singerName: item.singerName, publishDate: item.publicTime, totalNum: item.song_count }));
    if (list.length || offset > 0) return { type, ...result(list) };
    const box = await smartbox(keyword);
    return { type, items: rows(record(box.album).itemlist).map(item => mapAlbum({ albumMid: item.mid, albumName: item.name, singerName: item.singer })), total: num(record(box.album).count) ?? 0, hasMore: false };
  }
  const list = rows(record(body.song).list).map(mapTrack);
  if (list.length || offset > 0) return { type: 'song', ...result(list) };
  // Type-ahead songs carry mid + id but no album: resolve full track info in one call.
  const box = await smartbox(keyword);
  const ids = rows(record(box.song).itemlist).map(item => Number(item.id)).filter(Boolean);
  const tracks = ids.length ? await songsById(ids) : [];
  return { type: 'song', items: tracks, total: tracks.length, hasMore: false };
}

/** Track info for numeric song ids (keeps the given order). */
export async function songsById(ids: number[]): Promise<CatalogTrack[]> {
  const data = await qqRequest<Raw>('music.trackInfo.UniformRuleCtrl', 'CgiGetTrackInfo', { ids, types: ids.map(() => 0) });
  return rows(data.tracks).map(mapTrack);
}
