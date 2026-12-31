// Adapted for ESE Android from CoCo Music 590fd44 (GPL-3.0-only), 2026-12-31.
import type { SearchResult, SearchType } from '../types';
import { neteaseEapi } from './client';
import { mapAlbum, mapArtist, mapPlaylist, mapTrack, num, record, rows, type Raw } from './mappers';

const TYPE_CODES: Record<SearchType, number> = { song: 1, album: 10, artist: 100, playlist: 1000 };

/** Full search through the desktop cloudsearch endpoint, which returns song covers (al.picUrl). */
export async function search(keyword: string, type: SearchType, offset: number, limit: number): Promise<SearchResult> {
  const data = await neteaseEapi<Raw>('/api/cloudsearch/pc', { s: keyword, type: TYPE_CODES[type], limit, offset, total: true });
  const result = record(data.result);
  const page = <T>(items: T[], total: unknown) => {
    const count = num(total) ?? offset + items.length;
    return { items, total: count, hasMore: items.length > 0 && offset + items.length < count };
  };
  switch (type) {
    case 'album': return { type, ...page(rows(result.albums).map(mapAlbum), result.albumCount) };
    case 'artist': return { type, ...page(rows(result.artists).map(mapArtist), result.artistCount) };
    case 'playlist': return { type, ...page(rows(result.playlists).map(item => mapPlaylist(item)), result.playlistCount) };
    default: return { type: 'song', ...page(rows(result.songs).map(song => mapTrack(song)), result.songCount) };
  }
}
