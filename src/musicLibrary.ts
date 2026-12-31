import type { Platform } from "./musicProtocol";
import { delMany, get, getMany, promisifyRequest, set } from "idb-keyval";
import { store } from "./persistence";

export type Lyric = { at: number; text: string };
export type DiscCover = { src: string; full: boolean };
export type Track = {
  name: string;
  artist: string;
  coverKey: string;
  cover?: DiscCover;
  lyrics?: Lyric[];
  local?: StoredSong;
  online?: { source: Platform; id: string; cover?: string };
  trial?: { start: number; end: number };
  temporary?: boolean;
  temporaryLyrics?: boolean;
};

type StoredSong = { filename: string; audio: Blob; added: number };
const prefix = "ese-audio:";
const lyricsKey = (t: Track) => "ese-lrc:" + t.coverKey;
const lastKey = "ese-last-track";

function localTrack(local: StoredSong): Track {
  const title = local.filename.replace(/\.[^.]+$/, "");
  const split = title.indexOf(" - ");
  return {
    artist: split > 0 ? title.slice(0, split) : "本地音乐",
    name: split > 0 ? title.slice(split + 3) || title : title,
    // Reuse covers from before music files were persisted.
    coverKey:
      "ese-disc:file:" + JSON.stringify([local.filename, local.audio.size]),
    local,
  };
}

export function fromFile(file: File, added: number) {
  return localTrack({
    filename: file.name,
    audio: file.slice(0, file.size, file.type),
    added,
  });
}

// One record per song. IndexedDB returns Blob handles, without decoding the
// audio or converting it to JS strings. Only the selected track gets a URL.
export async function readLibrary() {
  const rows = await store("readonly", (s) =>
    promisifyRequest<StoredSong[]>(
      s.getAll(IDBKeyRange.bound(prefix, prefix + "\uffff")),
    ),
  );
  const saved = rows
    .filter(
      (row) =>
        typeof row?.filename === "string" &&
        row.audio instanceof Blob &&
        row.audio.size > 0,
    )
    .sort((a, b) => a.added - b.added);
  return {
    songs: saved.map(localTrack),
    last: await get<string>(lastKey, store),
  };
}

export async function restoreArtAndLyrics(tracks: Track[]) {
  const values = await getMany<unknown>(
    tracks.flatMap((t) => [t.coverKey, lyricsKey(t)]),
    store,
  );
  tracks.forEach((t, i) => {
    const cover = values[i * 2] as DiscCover | undefined;
    const lyrics = values[i * 2 + 1];
    if (
      !t.cover &&
      typeof cover?.src === "string" &&
      cover.src.startsWith("data:image/")
    )
      t.cover = cover;
    if (
      !t.lyrics &&
      Array.isArray(lyrics) &&
      lyrics.length &&
      lyrics.every(
        (line) => typeof line?.text === "string" && Number.isFinite(line.at),
      )
    )
      t.lyrics = lyrics;
  });
}

export function saveSong(track: Track) {
  return set(prefix + track.coverKey, track.local, store);
}
export function saveSelected(track: Track) {
  return set(lastKey, track.coverKey, store);
}
export function saveLyrics(track: Track, lyrics: Lyric[]) {
  return set(lyricsKey(track), lyrics, store);
}
export function removeSong(track: Track) {
  return delMany(
    [prefix + track.coverKey, lyricsKey(track), track.coverKey],
    store,
  );
}
