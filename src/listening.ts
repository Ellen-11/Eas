import { useEffect, useRef, useState } from "react";
import { del, get, set } from "idb-keyval";
import { store } from "./persistence";
import song from "./song.mp3";
import { hearts, type HeartStyle } from "./hearts";

type Lyric = { at: number; text: string };
export type DiscCover = { src: string; full: boolean };
export type Track = {
  name: string;
  artist: string;
  url: string;
  coverKey: string;
  cover?: DiscCover;
  lyrics?: Lyric[];
};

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
  const [audio] = useState(() => new Audio(song));
  const [tracks] = useState<Track[]>(() => [
    {
      name: "海风来信",
      artist: "ESE 音乐 · 纯音乐",
      url: song,
      coverKey: "ese-disc:sea",
    },
  ]);
  const [, repaint] = useState(0);
  async function restoreCover(track: Track) {
    try {
      const saved = await get<DiscCover>(track.coverKey, store);
      if (saved?.src?.startsWith("data:image/") && !track.cover) {
        track.cover = saved;
        repaint((n) => n + 1);
      }
    } catch {
      // Local playback also works when the browser blocks storage.
    }
  }
  useEffect(() => {
    void restoreCover(tracks[0]);
  }, [tracks]);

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
      for (const item of tracks.slice(1)) URL.revokeObjectURL(item.url);
    };
  }, [audio, tracks, clock]);

  function play(n = index, restart = false) {
    if (audio.getAttribute("src") !== tracks[n].url) {
      clock.stop();
      audio.src = tracks[n].url;
    } else if (restart || audio.ended) audio.currentTime = 0;
    selected.current = n;
    select(n);
    audio.play().catch((e) => {
      if (e.name !== "AbortError") toast("无法播放，请检查音频格式");
    });
  }
  function skip(direction: number) {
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
  function add(files: File[]) {
    const first = tracks.length;
    for (const file of files) {
      const title = file.name.replace(/\.[^.]+$/, "");
      const split = title.indexOf(" - ");
      const track = {
        artist: split > 0 ? title.slice(0, split) : "本地音乐",
        name: split > 0 ? title.slice(split + 3) || title : title,
        url: URL.createObjectURL(file),
        coverKey: "ese-disc:file:" + JSON.stringify([file.name, file.size]),
      };
      tracks.push(track);
      void restoreCover(track);
    }
    if (tracks.length > first) play(first);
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
    setCover,
    end,
    toast,
    // Replies can finish after a track change or a minimized player.
    nowPlaying: () => (audio.paused ? "" : tracks[selected.current].name),
    toggle: () => (audio.paused ? play() : audio.pause()),
  };
}

export type Listening = ReturnType<typeof useListening>;
