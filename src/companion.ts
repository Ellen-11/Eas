import type { Track } from "./musicLibrary";

export const intervals = { 克制: 120, 自然: 60, 活跃: 30, 自定义: 0 };
export const companionDefaults = {
  lyrics: false,
  analysis: false,
  active: false,
  remember: false,
  annotate: false,
  frequency: "自然" as keyof typeof intervals,
  seconds: 45,
  limit: 2,
  quiet: true,
};
export type Preferences = typeof companionDefaults;
export type SongRecord = {
  history?: { first: number; count: number; refs: number[] };
  analysis?: { version: string; text: string };
  notes?: { at: number; version: string; text: string }[];
};

export function normalizePreferences(input?: Partial<Preferences>) {
  const result = { ...companionDefaults };
  if (!input) return result;
  for (const k of [
    "lyrics",
    "analysis",
    "active",
    "remember",
    "annotate",
    "quiet",
  ] as const)
    if (typeof input[k] === "boolean") result[k] = input[k];
  if (input.frequency && Object.hasOwn(intervals, input.frequency))
    result.frequency = input.frequency;
  if (
    input.limit &&
    Number.isInteger(input.limit) &&
    input.limit >= 1 &&
    input.limit <= 5
  )
    result.limit = input.limit;
  if (
    input.seconds &&
    [15, 30, 45, 60, 90, 120, 180, 300].includes(input.seconds)
  )
    result.seconds = input.seconds;
  return result;
}

// The player and the model must see exactly the same trial segment.
export function playableLyrics(track: Track) {
  const trial = track.trial;
  return trial
    ? track.lyrics?.filter(
        (line) => line.at >= trial.start && line.at < trial.end,
      )
    : track.lyrics;
}
export function lyricIndex(rows: Track["lyrics"], time: number) {
  let i = -1;
  while (rows && i + 1 < rows.length && rows[i + 1].at <= time) i++;
  return i;
}

// An edit to lyrics or their timing invalidates cached results. Don't copy LRCs into chat storage.
export function lyricVersion(rows: Track["lyrics"]) {
  let h = 2166136261;
  for (const { at, text } of rows ?? []) {
    const value = at + ":" + text + "\n";
    for (let i = 0; i < value.length; i++)
      h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  }
  return String(h >>> 0);
}
