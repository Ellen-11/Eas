// Adapted for ESE Android from CoCo Music 590fd44 (GPL-3.0-only), 2026-12-31.
import { PlaybackUnavailableError } from '../errors';
import { attachWords, buildLyrics, parseWordLyrics } from '../lrc';
import type { AudioQuality, Lyrics, SongSource } from '../types';
import { NeteaseError, neteaseEapi } from './client';

import { num, record, rows, text, type Raw } from './mappers';

async function playbackItem(id: string, quality: AudioQuality) {
  const data = await neteaseEapi<Raw>('/api/song/enhance/player/url/v1', { ids: `[${id}]`, level: quality, encodeType: 'flac' });
  return rows(data.data).find(row => text(row.id) === id);
}

function playbackSource(id: string, item?: Raw): SongSource {
  const url = text(item?.url).replace(/^http:/, 'https:');
  if (!item || !url) {
    const code = num(item?.code);
    // 404: no copyright for this region/account; fee 1/4: VIP or paid album.
    if (code === 404) throw new PlaybackUnavailableError('该歌曲暂无版权，无法播放', 404);
    if ((code === 403 || code === -110 || code === 200) && [1, 4].includes(Number(item?.fee))) {
      throw new PlaybackUnavailableError('该歌曲需要会员或购买后播放', 403);
    }
    throw new NeteaseError('暂时无法获取播放地址，可能需要登录或会员', 404);
  }
  return audioSource(id, item, url);
}

function audioSource(id: string, item: Raw, url: string): SongSource {
  const result = { id, url, bitrate: num(item.br), level: text(item.level) || undefined };
  if (item.freeTrialInfo == null) return result;
  const { start: rawStart, end: rawEnd } = record(item.freeTrialInfo);
  const start = num(rawStart);
  const end = num(rawEnd);
  if (start === undefined || end === undefined || start < 0 || end <= start) {
    throw new NeteaseError('网易云音乐返回的试听片段信息无效');
  }
  return { ...result, trial: { start, end } };
}

export async function songSource(id: string, quality: AudioQuality = 'exhigh'): Promise<SongSource> {
  const [item, chorusRaw] = await Promise.all([
    playbackItem(id, quality),
    neteaseEapi<Raw>('/api/song/chorus', { id: `[${id}]` }, { auth: false }).catch(() => ({} as Raw)),
  ]);
  const chorusEntry = rows(chorusRaw.chorus)[0];
  const cStart = num(chorusEntry?.startTime);
  const cEnd = num(chorusEntry?.endTime);
  const chorus = cStart !== undefined && cEnd !== undefined && cEnd > cStart
    ? { start: Math.round(cStart / 1000), end: Math.round(cEnd / 1000) }
    : undefined;
  return { ...playbackSource(id, item), ...(chorus ? { chorus } : {}) };
}

/**
 * lyric_new (v1): original + translation. With a login the response also carries
 * `yrc` (逐字歌词); its word timing is attached to the LRC lines when present.
 */
export async function lyrics(id: string): Promise<Lyrics> {
  const data = await neteaseEapi<Raw>('/api/song/lyric/v1', { id, cp: false, tv: 0, lv: 0, rv: 0, kv: 0, yv: 0, ytv: 0, yrv: 0 });
  if (data.pureMusic === true || data.nolyric === true) return { lines: [], synced: false, instrumental: true };
  const built = buildLyrics(text(record(data.lrc).lyric), text(record(data.tlyric).lyric));
  const words = parseWordLyrics(text(record(data.yrc).lyric));
  return words.length && built.synced ? { ...built, lines: attachWords(built.lines, words) } : built;
}
