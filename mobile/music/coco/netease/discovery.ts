// Adapted for ESE Android from CoCo Music 590fd44 (GPL-3.0-only), 2026-12-31.
import { validId } from '../ids';
import { session } from '../session';
import { NeteaseError, neteaseRequest } from './client';
import { mapTrack, record, rows, SOURCE, text, type Raw } from './mappers';
/** The signed-in listener's daily songs, in NetEase's recommendation order. */
export async function dailySongs() {
  if (!session.get('netease')?.cookie.MUSIC_U) throw new NeteaseError('请先登录网易云音乐账号', 401);
  const response = await neteaseRequest<Raw>('/v3/discovery/recommend/songs', {}, { os: 'ios' });
  const songs = record(response.data).dailySongs;
  if (!Array.isArray(songs)) throw new NeteaseError('网易云未返回每日推荐歌曲列表');
  return { tracks: rows(songs).filter(song => text(song.id)).map(song => mapTrack(song)) };
}

export async function personalFm() {
  if (!session.get('netease')?.cookie.MUSIC_U) throw new NeteaseError('请先登录网易云音乐账号', 401);
  const response = await neteaseRequest('/v1/radio/get', {});
  return rows(response.data).map(song => mapTrack(song)).filter(track => validId(SOURCE, 'song', track.id));
}
