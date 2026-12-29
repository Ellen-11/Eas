import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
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
import { Avatar } from "./avatar";
import type { Person } from "./store";
import { active } from "./mind";
import { duration, parseLyrics, type Listening, type Track } from "./listening";
import { DiscEditor } from "./DiscEditor";
import { hearts, type HeartStyle } from "./hearts";
import "./listen.css";

const modeIcons = {
  列表循环: Repeat,
  单曲循环: Repeat1,
  随机播放: Shuffle,
  顺序播放: ListOrdered,
};

function Cover({ src }: { src?: string }) {
  return src ? (
    <img className="listenCover" src={src} alt="" />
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
          <Cover src={music.current.cover?.src} />
        </span>
      </span>
    </button>
  );
}

// Normalize the two different pen lengths to the same animation distance.
// The highlights reach the two ends of the heart at the same instant.
function HeartLink({
  heart,
  sample = false,
}: {
  heart: HeartStyle;
  sample?: boolean;
}) {
  const thread = useId();
  const outline = heart.outline.map((d, index) => (
    <path key={index} d={d} pathLength="50" />
  ));
  const sides = (
    <>
      <path d={heart.left} pathLength="50" />
      <path d={heart.right} pathLength="50" />
    </>
  );
  return (
    <svg
      className={sample ? "heartSample" : "heartLink"}
      data-heart={heart.name}
      viewBox={sample ? "10 -4 134 50" : "0 0 154 42"}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={thread}
          x1="0"
          x2="154"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#dbfff7" stopOpacity=".04" />
          <stop offset=".2" stopColor="#d9fff6" stopOpacity=".84" />
          <stop offset=".36" stopColor="#fff5f4" />
          <stop offset=".46" stopColor="#ffe2bb" stopOpacity=".45" />
          <stop offset=".54" stopColor="#ffe2bb" stopOpacity=".45" />
          <stop offset=".64" stopColor="#fff5f4" />
          <stop offset=".8" stopColor="#d9fff6" stopOpacity=".84" />
          <stop offset="1" stopColor="#dbfff7" stopOpacity=".04" />
        </linearGradient>
      </defs>
      <g className="pulseTrace" stroke={`url(#${thread})`}>
        {sides}
      </g>
      {!sample && (
        <g className="pulseLight" stroke="#fffdf7">
          {sides}
        </g>
      )}
      <g className="pulseHeart" stroke="#ffedd6">
        {outline}
      </g>
      {!sample && (
        <g className="heartGlow" stroke="#ffefd9">
          {outline}
        </g>
      )}
    </svg>
  );
}

function HeartPicker({
  selected,
  preview,
  cancel,
  apply,
}: {
  selected: HeartStyle;
  preview: (heart: HeartStyle) => void;
  cancel: () => void;
  apply: () => void;
}) {
  return (
    <div
      className="listenScrim heartScrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel();
      }}
    >
      <div
        className="listenSheet heartSheet"
        role="dialog"
        aria-label="心动连线"
      >
        <header>
          <button onClick={cancel}>取消</button>
          <h3>心动连线</h3>
          <button onClick={apply}>完成</button>
        </header>
        <div className="heartStyles">
          {hearts.map((heart, i) => (
            <button
              key={heart.name}
              aria-pressed={heart === selected}
              autoFocus={heart === selected}
              onClick={() => preview(heart)}
            >
              <HeartLink heart={heart} sample />
              <span>
                <b>0{i + 1}</b>
                {heart.name}
              </span>
              {heart === selected && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
    </div>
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
      <div className="duetFaces">
        <Avatar owner={-1} plain size={58} onProfile={profile} />
        <button
          className="chooseHeart"
          aria-label="心动连线"
          title="选择心动连线"
          onClick={chooseHeart}
        >
          <HeartLink heart={heart} />
        </button>
        <Avatar owner={0} plain size={58} onProfile={profile} />
      </div>
      <div className="duetTime">
        和<span>{name}</span>累计听了 <time>{total}</time>
      </div>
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
  const rows = music.current.lyrics;
  let index = -1;
  if (rows)
    while (
      index + 1 < rows.length &&
      rows[index + 1].at <= music.audio.currentTime
    )
      index++;
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [index, rows]);
  return (
    <div className="lyricView">
      {rows ? (
        <section>
          {rows.map((line, i) => (
            <button
              key={i}
              ref={i === index ? ref : null}
              aria-current={index === i}
              onClick={() => {
                music.audio.currentTime = line.at;
                if (music.audio.paused) music.play();
              }}
            >
              {line.text}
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
  remember: (text: string) => void;
};
export function ListenTogether({
  music,
  person,
  profile,
  close,
  chat,
  remember,
}: PlayerProps) {
  const { audio, playing, current, toast } = music;
  const [sheet, setSheet] = useState<"queue" | "more" | null>(null);
  const [previewHeart, setPreviewHeart] = useState<HeartStyle>();
  function chooseHeart() {
    setSheet(null);
    setPreviewHeart(music.heart);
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
  const memory = "和" + person.name + "一起听了《" + current.name + "》";
  const saved = person.notes.some(
    (n) => n.shared && active(n) && n.text === memory,
  );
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
    else if (previewHeart) setPreviewHeart(undefined);
    else if (sheet) setSheet(null);
    else if (lyrics) showLyrics(false);
    else close();
  }
  const lyricTarget = useRef<Track | null>(null);
  const importLrc = () => {
    lyricTarget.current = current;
    lrc.current?.click();
  };
  return (
    <div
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
        <div aria-hidden="true" className="listenScenery">
          <Cover src={current.cover?.src} />
        </div>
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
          inert={!!sheet || !!editing || !!previewHeart}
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
            heart={previewHeart ?? music.heart}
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
            <button
              aria-label={saved ? "已存入共同回忆" : "存为回忆"}
              title="存为回忆"
              aria-pressed={saved}
              onClick={() =>
                saved ? toast("已存入共同回忆") : remember(memory)
              }
            >
              <Heart size={26} fill={saved ? "currentColor" : "none"} />
            </button>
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
              {playing ? (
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
        {previewHeart && (
          <HeartPicker
            selected={previewHeart}
            preview={setPreviewHeart}
            cancel={() => setPreviewHeart(undefined)}
            apply={() => {
              music.setHeart(previewHeart);
              setPreviewHeart(undefined);
            }}
          />
        )}
        {sheet && (
          <div
            className="listenScrim"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSheet(null);
            }}
          >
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
                      <Cover src={item.cover?.src} />
                      <span>
                        <strong>{item.name}</strong>
                        <span>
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
                    {item.local && (
                      <button
                        className="removeTrack"
                        aria-label={"移除歌曲 " + item.name}
                        disabled={music.busy}
                        onClick={() => {
                          if (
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
                    : "歌曲、歌词和唱片图片保存在本机"}
              </p>
            </div>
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
        <Cover src={music.current.cover?.src} />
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
