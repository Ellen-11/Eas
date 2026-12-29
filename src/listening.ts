import { useEffect, useRef, useState } from "react";
import { del, set } from "idb-keyval";
import { store } from "./persistence";
import song from "./song.mp3";
import { hearts, type HeartStyle } from "./hearts";

import {
  fromFile,
  readLibrary,
  removeSong,
  restoreArtAndLyrics,
  saveLyrics,
  saveSelected,
  saveSong,
  type DiscCover,
  type Lyric,
  type Track,
} from "./musicLibrary";
export type { DiscCover, Track } from "./musicLibrary";

export const duration = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

export function parseLyrics(lrc: string): Lyric[] {
  const lines: Lyric[] = [];
  const offset = Number(lrc.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  for (const row of lrc.split(/\r?\n/)) {
    const text = row.replace(/^(?:\s*\[[^\]]*\])+/, "").trim();
    if (!text) continue;
    for (const stamp of row.matchAll(
      /\[(\d{1,3}):([0-5]?\d(?:\.\d{1,3})?)\]/g,
    )) {
      lines.push({
        at: Math.max(0, +stamp[1] * 60 + +stamp[2] - offset),
        text,
      });
    }
  }
  return lines.sort((a, b) => a.at - b.at);
}

// Save a single counter independently of the chat archive. A synchronous
// checkpoint on pagehide also covers refreshes during playback.
const listeningKey = "ese:totalListeningMs";
function listeningClock(toast: (message: string) => void) {
  let since: number | null = null;
  let warned = false;
  function savedMs() {
    try {
      const value = Number(localStorage.getItem(listeningKey));
      return Number.isFinite(value) && value >= 0 ? value : 0;
    } catch {
      return 0;
    }
  }
  let total = savedMs();
  function checkpoint() {
    if (since === null) return;
    const now = performance.now();
    total = Math.max(total, savedMs()) + (now - since);
    since = now;
    try {
      localStorage.setItem(listeningKey, String(total));
    } catch {
      if (!warned) toast("无法保存听歌时长，本次仍会计时");
      warned = true;
    }
  }
  return {
    start() {
      since ??= performance.now();
    },
    stop() {
      checkpoint();
      since = null;
    },
    checkpoint,
    tick() {
      if (since !== null && performance.now() - since >= 5000) checkpoint();
    },
    seconds() {
      return (total + (since === null ? 0 : performance.now() - since)) / 1000;
    },
  };
}

const heartKey = "ese:heart";
function savedHeart() {
  try {
    const saved = localStorage.getItem(heartKey);
    return hearts.find((heart) => heart.name === saved) ?? hearts[0];
  } catch {
    return hearts[0];
  }
}

const modes = ["列表循环", "单曲循环", "随机播放", "顺序播放"] as const;
export function useListening(toast: (msg: string) => void) {
  const [heart, selectHeart] = useState(savedHeart);
  function setHeart(style: HeartStyle) {
    selectHeart(style);
    try {
      localStorage.setItem(heartKey, style.name);
    } catch {
      toast("本机存储不可用，心动连线仅本次有效");
    }
  }
  const [{ audio, builtIn }] = useState(() => {
    const audio = new Audio(song);
    return { audio, builtIn: audio.src };
  });
  const [tracks] = useState<Track[]>(() => [
    {
      name: "海风来信",
      artist: "ESE 音乐 · 纯音乐",
      coverKey: "ese-disc:sea",
    },
  ]);
  const [, repaint] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const objectURL = useRef("");
  const interacted = useRef(false);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { songs, last } = await readLibrary();
        await restoreArtAndLyrics([tracks[0], ...songs]).catch(() =>
          toast("封面或歌词暂时无法读取，歌曲仍可播放"),
        );
        if (cancelled) return;
        tracks.push(...songs);
        const resume = tracks.findIndex((track) => track.coverKey === last);
        if (!interacted.current && resume > 0) selectSource(resume);
      } catch {
        if (!cancelled) toast("未能读取本机音乐库，请刷新重试");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [tracks]);

  async function setLyrics(track: Track, rows: Lyric[]) {
    if (!tracks.includes(track)) return;
    track.lyrics = rows;
    repaint((n) => n + 1);
    try {
      await saveLyrics(track, rows);
      track.temporaryLyrics = false;
      toast("歌词已保存到本机");
    } catch {
      track.temporaryLyrics = true;
      toast("歌词未保存，请检查本机存储空间");
    }
    repaint((n) => n + 1);
  }
  async function setCover(track: Track, cover?: DiscCover) {
    for (const item of tracks) {
      if (item.coverKey === track.coverKey) item.cover = cover;
    }
    repaint((n) => n + 1);
    try {
      if (cover) await set(track.coverKey, cover, store);
      else await del(track.coverKey, store);
      toast(cover ? "唱片图片已保存到本机" : "已恢复默认唱片");
    } catch {
      toast("本机存储不可用，换图仅本次有效");
    }
  }
  const [index, select] = useState(0);
  const selected = useRef(0);
  const [mode, setMode] = useState<(typeof modes)[number]>("顺序播放");
  const [joined, join] = useState(false);
  const [playing, setPlaying] = useState(false);

  const [clock] = useState(() => listeningClock(toast));
  useEffect(() => {
    function start() {
      if (audio.paused || audio.seeking || audio.ended || audio.readyState < 3)
        return;
      clock.start();
      setPlaying(true);
      join(true);
    }
    function stop() {
      clock.stop();
      setPlaying(false);
    }
    const starts = ["playing", "seeked"];
    const stops = ["pause", "seeking", "waiting", "ended", "emptied", "error"];
    starts.forEach((event) => audio.addEventListener(event, start));
    stops.forEach((event) => audio.addEventListener(event, stop));
    audio.addEventListener("timeupdate", clock.tick);
    document.addEventListener("visibilitychange", clock.checkpoint);
    window.addEventListener("pagehide", clock.checkpoint);
    return () => {
      clock.stop();
      starts.forEach((event) => audio.removeEventListener(event, start));
      stops.forEach((event) => audio.removeEventListener(event, stop));
      audio.removeEventListener("timeupdate", clock.tick);
      document.removeEventListener("visibilitychange", clock.checkpoint);
      window.removeEventListener("pagehide", clock.checkpoint);
      audio.pause();
      if (objectURL.current) URL.revokeObjectURL(objectURL.current);
    };
  }, [audio, tracks, clock]);

  function selectSource(n: number) {
    clock.stop();
    const previous = objectURL.current;
    const local = tracks[n].local;
    objectURL.current = local ? URL.createObjectURL(local.audio) : "";
    audio.src = objectURL.current || builtIn;
    if (previous) URL.revokeObjectURL(previous);
    selected.current = n;
    select(n);
  }
  function play(n = selected.current, restart = false) {
    interacted.current = true;
    if (selected.current !== n) selectSource(n);
    else if (restart || audio.ended) audio.currentTime = 0;
    void saveSelected(tracks[n]).catch(() => {});
    audio.play().catch((e) => {
      if (e.name !== "AbortError") toast("无法播放，请检查音频格式");
    });
  }
  function skip(direction: number) {
    const index = selected.current;
    const total = tracks.length;
    const step =
      mode === "随机播放" && total > 1
        ? 1 + Math.floor(Math.random() * (total - 1))
        : direction;
    play((index + step + total) % total, true);
  }
  useEffect(() => {
    audio.onended = () => {
      if (mode === "顺序播放" && index === tracks.length - 1) return;
      if (mode === "单曲循环") play(index, true);
      else skip(1);
    };
    return () => {
      audio.onended = null;
    };
  });
  async function add(files: File[]) {
    if (loading || busy || !files.length) return;
    const pending: Track[] = [];
    const fresh: Track[] = [];
    const known = new Map(tracks.map((t) => [t.coverKey, t]));
    let first: Track | undefined;
    let added = Math.max(Date.now(), (tracks.at(-1)?.local?.added ?? 0) + 1);
    for (const file of files) {
      if (!file.size) continue;
      const next = fromFile(file, added++);
      const existing = known.get(next.coverKey);
      const track = existing ?? next;
      first ??= track;
      if (!existing) {
        known.set(track.coverKey, track);
        tracks.push(track);
        fresh.push(track);
        pending.push(track);
      } else if (existing.temporary && !pending.includes(existing))
        pending.push(existing);
    }
    if (!first) return toast("文件为空，请重新选择");
    // Start playback in the picker event for browsers requiring a user gesture.
    play(tracks.indexOf(first), true);
    if (!pending.length) return toast("已在本机音乐库中");
    setBusy(true);
    void navigator.storage?.persist?.().catch(() => false);
    if (fresh.length) {
      void restoreArtAndLyrics(fresh)
        .then(() => repaint((n) => n + 1))
        .catch(() => {});
    }
    let failed = 0;
    // Commit separately so a quota failure never rolls back earlier songs.
    for (const track of pending) {
      try {
        await saveSong(track);
        track.temporary = false;
        if (track.temporaryLyrics && track.lyrics)
          await setLyrics(track, track.lyrics);
      } catch {
        track.temporary = true;
        failed++;
      }
    }
    toast(
      failed
        ? failed + " 首仅本次可用，请检查存储空间"
        : "已保存 " + pending.length + " 首到本机",
    );
    setBusy(false);
  }
  async function remove(track: Track) {
    if (!track.local || busy || loading || !tracks.includes(track)) return;
    setBusy(true);
    try {
      if (!track.temporary) await removeSong(track);
      const n = tracks.indexOf(track);
      if (selected.current === n) {
        end();
        selectSource(0);
        void saveSelected(tracks[0]).catch(() => {});
      } else if (selected.current > n) {
        selected.current--;
        select(selected.current);
      }
      tracks.splice(n, 1);
      toast("已从音乐库移除");
    } catch {
      toast("移除失败，请重试");
    } finally {
      setBusy(false);
    }
  }
  function end() {
    audio.pause();
    audio.currentTime = 0;
    clock.stop();
    setPlaying(false);
    join(false);
  }
  function cycle() {
    const next = modes[(modes.indexOf(mode) + 1) % modes.length];
    setMode(next);
    toast(next);
  }
  return {
    audio,
    tracks,
    index,
    current: tracks[index],
    heart,
    setHeart,
    playing,
    joined,
    seconds: clock.seconds,
    mode,
    cycle,
    play,
    skip,
    add,
    loading,
    busy,
    remove,
    setLyrics,
    setCover,
    end,
    toast,
    // Replies can finish after a track change or a minimized player.
    nowPlaying: () => (audio.paused ? "" : tracks[selected.current].name),
    toggle: () => (audio.paused ? play() : audio.pause()),
  };
}

export type Listening = ReturnType<typeof useListening>;
