import { paperClass } from "./looks";
import { useBackStep } from "./androidBack";
import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";
import {
  PhoneIncoming,
  PhoneOutgoing,
  Phone,
  Ellipsis,
  ListChecks,
  Download,
  ChevronLeft,
  ChevronRight,
  Check,
  ScanLine,
  Heart,
} from "lucide-react";
import { domToBlob } from "modern-screenshot";
import { Avatar } from "./avatar";
import { screenshotFont } from "./fonts";
import {
  db,
  clock,
  type Message,
  type Person,
  type VoiceRecord,
} from "./store";
import { ymd } from "./mind";
import "./record-shot.css";

const when = (t: number) => ymd(t).replaceAll("-", ".") + "  " + clock(t);
function lengthOfCall(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .slice(seconds >= 3600 ? 0 : 1)
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
function callResult(c: VoiceRecord) {
  if (c.outcome === "missed") return "无人接听";
  if (c.outcome === "declined") return "对方已拒接";
  return lengthOfCall(c.seconds);
}
function callText(c: VoiceRecord) {
  return (c.fromMe ? "来电" : "去电") + " · " + callResult(c);
}
function CallList({ rows }: { rows: VoiceRecord[] }) {
  return (
    <div className="callList">
      {rows.map((c, i) => (
        <div key={c.t}>
          {(!i || ymd(rows[i - 1].t) !== ymd(c.t)) && (
            <strong className="callDate">
              {ymd(c.t).replaceAll("-", " · ")}
            </strong>
          )}
          <div className="callRow">
            <span>
              {c.fromMe ? (
                <PhoneIncoming size={19} />
              ) : (
                <PhoneOutgoing size={19} />
              )}
            </span>
            <div className="grow">
              <strong>{c.fromMe ? "来电" : "去电"}</strong>
              <small>语音通话 · {clock(c.t)}</small>
            </div>
            <time>{callResult(c)}</time>
          </div>
        </div>
      ))}
    </div>
  );
}
type Props = {
  p: Person;
  start?: Message;
  renderLine: (m: Message, prev: Message | undefined) => ReactNode;
};
type Item = Message | VoiceRecord;
const keys = (rows: Item[]) => new Set(rows.map((m) => m.t));
export function RecordShot({ p, start, renderLine }: Props) {
  // Freeze the list on open. A new reply must not appear in a selection without consent.
  const [chats] = useState(() => p.messages.slice());
  const [calls] = useState(() => p.calls.slice());
  const [chatIDs, chatSet] = useState(() =>
    keys(chats.slice(start ? Math.max(0, chats.indexOf(start)) : -12)),
  );
  const [callIDs, callSet] = useState(() => keys(calls.slice(0, 12)));
  const [voice, switchTab] = useState(false);
  const [edit, setEdit] = useState(false);
  const [page, turn] = useState(0);
  const [size, setSize] = useState(36);
  const [busy, loading] = useState(false);
  const [error, issue] = useState("");
  const [png, setPNG] = useState<Blob>();
  const [url, setURL] = useState("");
  useBackStep(!!png || edit || voice, () => {
    if (busy) return;
    if (png) setPNG(undefined);
    else if (edit) setEdit(false);
    else {
      reset();
      switchTab(false);
    }
  });
  const canvas = useRef<HTMLDivElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  const rows: Item[] = voice ? calls : chats;
  const ids = voice ? callIDs : chatIDs,
    set = voice ? callSet : chatSet;
  const selected = rows.filter((m) => ids.has(m.t));
  const slice = selected.slice(page * size, (page + 1) * size);
  const pages = Math.ceil(selected.length / size);
  const l = db.look;
  useEffect(() => {
    if (!png) {
      setURL("");
      return;
    }
    const u = URL.createObjectURL(png);
    setURL(u);
    return () => URL.revokeObjectURL(u);
  }, [png]);
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
    const node = canvas.current;
    if (!node) return;
    const check = () => {
      if (node.offsetHeight > 6400 && slice.length > 1) {
        const next = Math.max(1, Math.floor(size / 2));
        turn(Math.floor((page * size) / next));
        setSize(next);
      }
    };
    const resize = new ResizeObserver(check);
    resize.observe(node);
    return () => resize.disconnect();
  }, [edit, page, voice, size, !!png]);
  function reset() {
    setPNG(undefined);
    issue("");
    turn(0);
    setSize(36);
  }
  async function generate() {
    const node = canvas.current;
    if (!node || busy) return;
    loading(true);
    issue("");
    try {
      await document.fonts.ready;
      const font = voice ? false : await screenshotFont();
      const blob = await domToBlob(node, {
        scale: Math.min(2, 8000 / node.offsetHeight),
        backgroundColor: l.paper,
        font,
        type: "image/png",
        // Computed styles already resolve var(). Copying the inherited image
        // variables onto every cloned message can exhaust mobile memory.
        includeStyleProperties: Array.from(getComputedStyle(node)).filter(
          (name) => !name.startsWith("--"),
        ),
        // Only local, embedded image resources are part of the build.
        filter: (node) => node.nodeName !== "STYLE",
      });
      if (!blob.size) throw Error();
      setPNG(blob);
    } catch {
      issue("图片生成失败，请减少所选记录后重试。");
    } finally {
      loading(false);
    }
  }
  const newest = voice ? rows : [...rows].reverse();
  return (
    <div className="shotPanel">
      {!png && (
        <div className="shotTabs">
          {["聊天记录", "通话记录"].map((label, i) => (
            <button
              key={label}
              disabled={busy}
              aria-pressed={voice === !!i}
              onClick={() => {
                if (voice !== !!i) {
                  reset();
                  setEdit(false);
                  switchTab(!!i);
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {png ? (
        <div className="shotTools">
          <button onClick={() => setPNG(undefined)}>
            <ChevronLeft size={16} />
            返回预览
          </button>
          <small>长按图片也可保存</small>
        </div>
      ) : (
        rows.length > 0 && (
          <div className="shotTools">
            <strong>已选 {ids.size} 条</strong>
            {edit ? (
              <>
                <button onClick={() => set(keys(newest.slice(0, 12)))}>
                  最近 12 条
                </button>
                <button onClick={() => set(keys(rows))}>全选</button>
                <button onClick={() => set(new Set())}>清空</button>
              </>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  reset();
                  setEdit(true);
                }}
              >
                <ListChecks size={17} />
                选择记录
              </button>
            )}
          </div>
        )
      )}
      <div ref={scroll} className="shotScroll">
        {png ? (
          <img
            className="shotResult"
            src={url || undefined}
            alt="他的视角截图"
          />
        ) : !rows.length ? (
          <div className="shotEmpty">
            {voice ? <Phone size={28} /> : <ScanLine size={28} />}
            <strong>{voice ? "还没有通话记录" : "还没有聊天记录"}</strong>
            {voice && (
              <span>
                在聊天页拨打语音通话，挂断后就能在这里看到时间和时长。仅记录本次更新后的通话。
              </span>
            )}
          </div>
        ) : edit ? (
          <div className="shotSelect">
            {newest.map((m) => (
              <label key={m.t}>
                <input
                  type="checkbox"
                  checked={ids.has(m.t)}
                  onChange={(e) => {
                    const next = new Set(ids);
                    if (e.target.checked) next.add(m.t);
                    else next.delete(m.t);
                    set(next);
                  }}
                />
                <div className="grow">
                  <small>
                    {"seconds" in m ? "" : (m.me ? db.me.name : p.name) + " · "}
                    {when(m.t)}
                  </small>
                  <span>{"seconds" in m ? callText(m) : m.text}</span>
                </div>
              </label>
            ))}
          </div>
        ) : (
          <div ref={canvas} className="shotCanvas" inert>
            <div className={paperClass(l.wall)} />
            {!voice && <div className="pet" />}
            <div className="top row">
              <Avatar owner={-1} />
              <button className="who">
                <strong>{db.me.name}</strong>
                <small>
                  {voice ? (
                    "语音通话记录"
                  ) : (
                    <>
                      <i />
                      在线
                    </>
                  )}
                </small>
              </button>
              <div className="spacer" />
              <button>
                <Phone />
              </button>
              <button>
                <Ellipsis />
              </button>
              <div className="lace" />
              <div className="ribbon" />
            </div>
            {voice ? (
              <CallList rows={slice as VoiceRecord[]} />
            ) : (
              <div
                className="log"
                style={{ fontSize: db.size, fontFamily: db.font }}
              >
                {(slice as Message[]).map((m, i, arr) =>
                  renderLine(m, arr[i - 1]),
                )}
              </div>
            )}
            <div className="shotEnd">
              <Heart size={13} />
            </div>
          </div>
        )}
      </div>
      {rows.length > 0 && (
        <div className="shotFoot">
          {error && <small role="alert">{error}</small>}
          {!edit && pages > 1 && (
            <div className="shotPager">
              <button
                aria-label="上一张"
                disabled={busy || !page}
                onClick={() => {
                  setPNG(undefined);
                  turn(page - 1);
                }}
              >
                <ChevronLeft size={17} />
              </button>
              <small>
                长图 {page + 1} / {pages} · 分张保存
              </small>
              <button
                aria-label="下一张"
                disabled={busy || page + 1 === pages}
                onClick={() => {
                  setPNG(undefined);
                  turn(page + 1);
                }}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}
          {png ? (
            <a
              className="primary"
              href={url || undefined}
              download={
                "ESE-" +
                (voice ? "通话" : "聊天") +
                "-他的视角-" +
                ymd() +
                "-" +
                (page + 1) +
                ".png"
              }
            >
              <Download size={17} />
              保存图片
            </a>
          ) : edit ? (
            <button
              disabled={!ids.size}
              className="primary"
              onClick={() => setEdit(false)}
            >
              <Check size={17} />
              预览所选记录
            </button>
          ) : (
            <button className="primary" disabled={busy} onClick={generate}>
              <ScanLine size={17} />
              {busy ? "正在生成…" : pages > 1 ? "生成本页截图" : "生成长截图"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
