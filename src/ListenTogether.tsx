import { OnlineMusic } from "./OnlineMusic";
import { platforms } from "./musicProtocol";
import { useSwipeBack } from "./useSwipeBack";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  AudioLines,
  Check,
  ChevronDown,
  Ellipsis,
  FileMusic,
  Headphones,
  Heart,
  HeartPulse,
  ImagePlus,
  RotateCcw,
  ListMusic,
  Library,
  LoaderCircle,
  ListOrdered,
  LogOut,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from "lucide-react";
import { LinkedAvatars, useHeartPicker } from "./HeartLink";
import { db, type Person } from "./store";
import { lyricIndex, lyricVersion, playableLyrics } from "./companion";
import { duration, parseLyrics, type Listening, type Track } from "./listening";
import { DiscEditor } from "./DiscEditor";
import type { HeartStyle } from "./hearts";
import { useListeningScene } from "./ListeningScene";
import "./listen.css";

const modeIcons = {
  列表循环: Repeat,
  单曲循环: Repeat1,
  随机播放: Shuffle,
  顺序播放: ListOrdered,
};

function Cover({ src }: { src?: string }) {
  const [failed, setFailed] = useState<string>();
  return src && src !== failed ? (
    <img className="listenCover" src={src} alt="" onError={() => setFailed(src)} />
  ) : (
    <span className="listenCover" />
  );
}

function Turntable({
  music,
  flip,
  chooseCover,
}: {
  music: Listening;
  flip: () => void;
  chooseCover: () => void;
}) {
  const start = useRef(0);
  const pending = useRef<number | undefined>(undefined);
  function cancelTap() {
    window.clearTimeout(pending.current);
    pending.current = undefined;
  }
  useEffect(() => cancelTap, [music.current]);
  return (
    <button
      className="turntable"
      data-no-back-swipe=""
      aria-label="查看歌词"
      title="单击看歌词，双击换图"
      aria-description="双击唱片更换图片，也可以在听歌选项中自定义唱片图片"
      onClick={(event) => {
        // Mobile browsers can send two isolated clicks instead of dblclick.
        // Open the native picker during the second click, while it is trusted.
        if (event.detail === 0) {
          cancelTap();
          flip();
        } else if (pending.current !== undefined) {
          cancelTap();
          chooseCover();
        } else {
          pending.current = window.setTimeout(() => {
            pending.current = undefined;
            flip();
          }, 340);
        }
      }}
      onTouchStart={(e) => {
        start.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const delta = e.changedTouches[0].clientX - start.current;
        if (Math.abs(delta) > 55) {
          cancelTap();
          if (music.tracks.length > 1) music.skip(delta > 0 ? -1 : 1);
        }
      }}
    >
      <span className="wax" data-full={!!music.current.cover?.full}>
        <span className="labelArt" key={music.index}>
          <Cover
            src={music.current.cover?.src ?? music.current.online?.cover}
          />
        </span>
      </span>
    </button>
  );
}

function Duet({
  heart,
  chooseHeart,
  name,
  seconds,
  profile,
}: {
  heart: HeartStyle;
  chooseHeart: () => void;
  name: string;
  seconds: number;
  profile: (id: number) => void;
}) {
  const hours = Math.floor(seconds / 3600);
  const total =
    (hours ? String(hours).padStart(2, "0") + ":" : "") +
    duration(seconds % 3600);
  return (
    <div className="duet">
      <LinkedAvatars
        heart={heart}
        chooseHeart={chooseHeart}
        profile={profile}
      />
      <div className="duetTime">
        和<span>{name}</span>累计听了 <time>{total}</time>
      </div>
    </div>
  );
}

function SongDetails({ track }: { track: Track }) {
  const song = db.listens[track.coverKey];
  if (!song) return null;
  const { history, analysis } = song;
  const summary = db.companion.analysis && analysis &&
    analysis.version === lyricVersion(playableLyrics(track)) && analysis.text;
  if (!(db.companion.remember && history) && !summary) return null;
  return (
    <div className="songDetails">
      {db.companion.remember && history && <strong>
        {new Date(history.first).toLocaleDateString("zh-CN")} 初听 · 一起听过 {history.count} 次
      </strong>}
      {summary && <div>{track.trial ? "试听片段" : "歌词分析"} · {summary}</div>}
    </div>
  );
}

function LyricView({
  music,
  back,
  importLrc,
}: {
  music: Listening;
  back: () => void;
  importLrc: () => void;
}) {
  const preview = music.current.trial;
  const rows = useMemo(() => playableLyrics(music.current), [music.current.lyrics, preview]);
  const index = lyricIndex(rows, music.audio.currentTime + (preview?.start ?? 0));
  const notes = db.listens[music.current.coverKey]?.notes;
  const byTime = useMemo(() => {
    const version = notes?.length ? lyricVersion(rows) : "";
    return new Map(notes?.filter(n => n.version === version).map(n => [n.at, n.text]));
  }, [rows, notes]);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [index, rows, notes]);
  return (
    <div className="lyricView">
      {rows?.length ? (
        <section>
          {rows.map((line, i) => (
            <button
              key={i}
              ref={i === index ? ref : null}
              aria-current={index === i}
              onClick={() => {
                music.audio.currentTime = line.at - (preview?.start ?? 0);
                if (music.audio.paused) music.play();
              }}
            >
              {line.text}
              {byTime.has(line.at) && (
                <small className="lyricNote">{db.people[0].name || "角色"} · {byTime.get(line.at)}</small>
              )}
            </button>
          ))}
        </section>
      ) : (
        <div className="emptyLyrics">
          <Music2 size={26} />
          {music.index === 0 ? "纯音乐，请欣赏" : "还没有歌词"}
          <button onClick={importLrc}>导入 LRC 歌词</button>
        </div>
      )}
      <button className="backToDisc" onClick={back}>
        返回唱片
      </button>
    </div>
  );
}

type PlayerProps = {
  music: Listening;
  person: Person;
  profile: (n: number) => void;
  close: () => void;
  chat: () => void;
};
export function ListenTogether({
  music,
  person,
  profile,
  close,
  chat,
}: PlayerProps) {
  const { audio, playing, current, toast } = music;
  const { backdrop, colors } = useListeningScene(
    current.cover?.src ?? current.online?.cover,
  );
  const [sheet, setSheet] = useState<"queue" | "more" | "online" | null>(null);
  const link = useHeartPicker(music);
  function chooseHeart() {
    setSheet(null);
    link.open();
  }
  const [lyrics, showLyrics] = useState(false);
  const [, update] = useState(0);
  const files = useRef<HTMLInputElement>(null);
  const lrc = useRef<HTMLInputElement>(null);
  const cover = useRef<HTMLInputElement>(null);
  const target = useRef(current);
  const [editing, edit] = useState<{ track: Track; image: HTMLImageElement }>();
  function chooseCover() {
    // Remember the song even if playback advances in the native file picker.
    target.current = editing?.track ?? current;
    cover.current?.click();
  }
  const swipe = useRef(0);
  const Mode = modeIcons[music.mode];
  const total = Number.isFinite(audio.duration) ? audio.duration : 0;
  const pos = audio.currentTime;
  useEffect(() => {
    // Only repaint the open player, never the full chat on each timeupdate.
    const refresh = () => update((n) => n + 1);
    const events = [
      "timeupdate",
      "durationchange",
      "loadedmetadata",
      "seeking",
    ];
    events.forEach((name) => audio.addEventListener(name, refresh));
    return () =>
      events.forEach((name) => audio.removeEventListener(name, refresh));
  }, [audio]);
  function dismiss() {
    if (editing) edit(undefined);
    else if (link.picker) link.cancel();
    else if (sheet === "online") setSheet("queue");
    else if (sheet) setSheet(null);
    else if (lyrics) showLyrics(false);
    else close();
  }
  const swipeBack = useSwipeBack(
    editing || link.picker || sheet || lyrics ? dismiss : undefined,
  );
  const lyricTarget = useRef<Track | null>(null);
  const importLrc = () => {
    lyricTarget.current = current;
    lrc.current?.click();
  };
  return (
    <div
      ref={swipeBack}
      className="shade listenStage"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss();
      }}
    >
      <div
        className="player listenPlayer"
        role="dialog"
        aria-modal="true"
        aria-label="一起听歌"
        data-playing={playing}
      >
        {backdrop}
        {editing && (
          <DiscEditor
            key={editing.image.src}
            image={editing.image}
            track={editing.track}
            cancel={() => edit(undefined)}
            choose={chooseCover}
            apply={(value) => {
              void music.setCover(editing.track, value);
              edit(undefined);
              showLyrics(false);
            }}
          />
        )}
        <div
          className="listenBody"
          data-cover-tone={colors?.tone}
          style={colors && ({ "--accent": colors.accent } as CSSProperties)}
          inert={!!sheet || !!editing || !!link.picker}
          hidden={!!editing}
        >
          <header
            className="listenTop"
            onTouchStart={(e) => {
              swipe.current = e.touches[0].clientY;
            }}
            onTouchEnd={(e) => {
              if (e.changedTouches[0].clientY - swipe.current > 62) close();
            }}
          >
            <button
              aria-label="关闭"
              title="收起播放器"
              autoFocus
              onClick={close}
            >
              <ChevronDown size={29} />
            </button>
            <h3>
              <Headphones size={18} />
              一起听
            </h3>
            <button aria-label="听歌选项" onClick={() => setSheet("more")}>
              <Ellipsis size={27} />
            </button>
          </header>
          <Duet
            heart={link.heart}
            chooseHeart={chooseHeart}
            name={person.name}
            seconds={music.seconds()}
            profile={profile}
          />
          <div className="deck">
            {lyrics ? (
              <LyricView
                music={music}
                back={() => showLyrics(false)}
                importLrc={importLrc}
              />
            ) : (
              <Turntable
                music={music}
                flip={() => showLyrics(true)}
                chooseCover={chooseCover}
              />
            )}
          </div>
          <div className="listenInfo">
            <button
              className="listenName"
              title={current.name}
              onClick={() => showLyrics(!lyrics)}
            >
              <strong>{current.name}</strong>
              <span>
                {music.resolving
                  ? "正在连接… · "
                  : current.trial
                    ? "试听 · "
                    : ""}
                {current.online && platforms[current.online.source] + " · "}
                {current.artist}
                {current.temporary
                  ? " · 仅本次可用"
                  : current.temporaryLyrics
                    ? " · 歌词未保存"
                    : music.busy
                      ? " · 正在保存…"
                      : ""}
              </span>
            </button>
            <span className="listenHeart" aria-hidden="true">
              <Heart size={26} fill="none" />
            </span>
            <button aria-label="边听边聊" onClick={chat}>
              <MessageCircle size={25} />
            </button>
          </div>
          <div className="listenProgress">
            <small>{duration(pos)}</small>
            <input
              type="range"
              aria-label="播放进度"
              min="0"
              max={total}
              step="0.01"
              value={Math.min(pos, total)}
              disabled={!total}
              aria-valuetext={duration(pos) + " / " + duration(total)}
              style={
                {
                  "--progress": (total ? (pos / total) * 100 : 0) + "%",
                } as CSSProperties
              }
              onChange={(e) => {
                audio.currentTime = +e.target.value;
                update((n) => n + 1);
              }}
            />
            <span>{duration(total)}</span>
          </div>
          <div className="listenControls">
            <button
              aria-label={music.mode}
              title={music.mode}
              onClick={music.cycle}
            >
              <Mode size={24} />
            </button>
            <button aria-label="上一曲" onClick={() => music.skip(-1)}>
              <SkipBack size={26} fill="currentColor" />
            </button>
            <button
              className="listenToggle"
              aria-label="播放或暂停"
              title={playing ? "暂停" : "播放"}
              onClick={music.toggle}
            >
              {music.resolving ? (
                <LoaderCircle size={25} />
              ) : playing ? (
                <Pause size={27} fill="currentColor" />
              ) : (
                <Play size={27} fill="currentColor" />
              )}
            </button>
            <button aria-label="下一曲" onClick={() => music.skip(1)}>
              <SkipForward size={26} fill="currentColor" />
            </button>
            <button aria-label="播放列表" onClick={() => setSheet("queue")}>
              <ListMusic size={26} />
            </button>
          </div>
        </div>
        {link.picker}
        {sheet && (
          <div
            className="listenScrim"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSheet(null);
            }}
          >
            {sheet === "online" ? (
              <OnlineMusic
                music={music}
                close={() => setSheet(null)}
                back={() => setSheet("queue")}
              />
            ) : (
              <div
                className="listenSheet"
                role="dialog"
                aria-label={sheet === "queue" ? "播放列表" : "听歌选项"}
              >
                <header>
                  <h3>
                    {sheet === "queue" ? (
                      <>
                        播放列表 <span>({music.tracks.length})</span>
                      </>
                    ) : (
                      "一起听"
                    )}
                  </h3>
                  <button
                    className="importTrack"
                    disabled={music.loading || music.busy}
                    onClick={() => files.current?.click()}
                  >
                    <Plus size={16} />
                    {music.loading
                      ? "读取中…"
                      : music.busy
                        ? "处理中…"
                        : "导入歌曲"}
                  </button>
                  <button
                    aria-label="收起"
                    autoFocus
                    onClick={() => setSheet(null)}
                  >
                    <X size={21} />
                  </button>
                </header>
                {window.eseMusic && (
                  <button
                    className="catalogOpen"
                    aria-label="在线音乐"
                    onClick={() => setSheet("online")}
                  >
                    <Library size={19} />
                    在线音乐 <small>网易云 · QQ 音乐</small>
                  </button>
                )}
                {sheet === "queue" ? (
                  music.tracks.map((item, n) => (
                    <div className="queueRow" key={item.coverKey}>
                      <button
                        className="queueTrack"
                        aria-current={n === music.index}
                        onClick={() => {
                          music.play(n, true);
                          setSheet(null);
                        }}
                      >
                        <Cover src={item.cover?.src ?? item.online?.cover} />
                        <span>
                          <strong>{item.name}</strong>
                          <span>
                            {item.online &&
                              platforms[item.online.source] + " · "}
                            {item.artist}
                            {item.temporary
                              ? " · 仅本次可用"
                              : item.temporaryLyrics
                                ? " · 歌词未保存"
                                : ""}
                          </span>
                        </span>
                        {n === music.index &&
                          (playing ? (
                            <AudioLines size={20} />
                          ) : (
                            <Check size={19} />
                          ))}
                      </button>
                      {(item.local || item.online) && (
                        <button
                          className="removeTrack"
                          aria-label={"移除歌曲 " + item.name}
                          disabled={music.busy}
                          onClick={() => {
                            if (
                              item.online ||
                              confirm(
                                "从本机音乐库移除《" +
                                  item.name +
                                  "》及其封面和歌词？原文件不受影响。",
                              )
                            )
                              void music.remove(item);
                          }}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <>
                    <SongDetails track={current} />
                    <button onClick={chooseCover}>
                      <ImagePlus size={20} />
                      自定义唱片图片
                    </button>
                    {current.cover && (
                      <button
                        onClick={() => {
                          void music.setCover(current);
                          setSheet(null);
                        }}
                      >
                        <RotateCcw size={20} />
                        恢复默认唱片
                      </button>
                    )}
                    <button onClick={chooseHeart}>
                      <HeartPulse size={20} />
                      心动连线
                    </button>
                    <button onClick={importLrc}>
                      <FileMusic size={20} />
                      导入 LRC 歌词
                    </button>
                    <button
                      onClick={() => {
                        showLyrics(!lyrics);
                        setSheet(null);
                      }}
                    >
                      <Music2 size={20} />
                      {lyrics ? "返回唱片" : "查看歌词"}
                    </button>
                    {music.joined && (
                      <button
                        onClick={() => {
                          music.end();
                          close();
                        }}
                      >
                        <LogOut size={20} />
                        结束一起听
                      </button>
                    )}
                  </>
                )}
                <p>
                  {music.tracks.some((t) => t.temporary || t.temporaryLyrics)
                    ? "部分内容未保存，请检查本机空间后重新导入"
                    : music.busy
                      ? "正在更新本机音乐库，请稍候"
                      : music.tracks.some((t) => t.online)
                        ? "本地曲目保存在本机，在线曲目仅本次排队"
                        : "歌曲、歌词和唱片图片保存在本机"}
                </p>
              </div>
            )}
          </div>
        )}
        <input
          ref={files}
          type="file"
          aria-label="选择歌曲"
          accept="audio/*"
          hidden
          multiple
          onChange={(e) => {
            const selected = Array.from(e.target.files || []);
            e.target.value = "";
            if (!selected.length) return;
            void music.add(selected);
            showLyrics(false);
            setSheet(null);
          }}
        />
        <input
          ref={cover}
          type="file"
          aria-label="选择歌曲封面"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            const track = target.current;
            const url = URL.createObjectURL(f);
            try {
              const image = new Image();
              image.src = url;
              await image.decode();
              if (!image.naturalWidth || !image.naturalHeight) throw Error();
              edit({ track, image });
              setSheet(null);
            } catch {
              toast("图片读取失败，请换张图片");
            } finally {
              URL.revokeObjectURL(url);
            }
          }}
        />
        <input
          ref={lrc}
          type="file"
          aria-label="选择歌词"
          accept=".lrc,.txt"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            const track = lyricTarget.current ?? current;
            lyricTarget.current = null;
            if (f.size > 1024 * 1024)
              return toast("请选择小于 1 MB 的歌词文件");
            try {
              const rows = parseLyrics(await f.text());
              if (!rows.length) return toast("没有找到带时间标记的歌词");
              void music.setLyrics(track, rows);
              if (track === music.current) showLyrics(true);
              setSheet(null);
              update((n) => n + 1);
            } catch {
              toast("歌词读取失败，请重试");
            }
          }}
        />
      </div>
    </div>
  );
}

export function MiniPlayer({
  music,
  expand,
}: {
  music: Listening;
  expand: () => void;
}) {
  return (
    <div
      className="listenMini"
      data-playing={music.playing}
      data-full={music.current.cover?.full}
    >
      <button className="miniName" onClick={expand} aria-label="展开一起听">
        <Cover src={music.current.cover?.src ?? music.current.online?.cover} />
        <span>一起听 · {music.current.name}</span>
      </button>
      <button
        aria-label={music.playing ? "暂停音乐" : "继续播放"}
        onClick={music.toggle}
      >
        {music.playing ? (
          <Pause size={15} fill="currentColor" />
        ) : (
          <Play size={15} fill="currentColor" />
        )}
      </button>
      <button aria-label="下一曲" onClick={() => music.skip(1)}>
        <SkipForward size={16} fill="currentColor" />
      </button>
      <button aria-label="结束一起听" onClick={music.end}>
        <X size={17} />
      </button>
    </div>
  );
}
