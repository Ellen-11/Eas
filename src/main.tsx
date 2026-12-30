import { cancelCoupleActivity, commitCoupleAction } from "./coupleActivity";
import { CoupleFeed } from "./CoupleFeed";
import { ReactionTray } from "./ReactionTray";
import { ReactionArt } from "./Kitten";
import { availableReactions } from "./reactions";
import { TransferCard, TransferDetail, TransferForm } from "./TransferCard";
import { settle, transferText } from "./transfer";
import { ModelPanel } from "./ModelPanel";
import { cancelRoutes, hasBinding, baseUrl } from "./routing";
import { Records } from "./Records";
import { RecordShot } from "./RecordShot";
import { MindPanel } from "./MindPanel";
import {
  active,
  care,
  consider,
  fact,
  forgetSource,
  maintain,
  observe,
  profile as getProfile,
  remember,
  retire,
  setProfile,
  ymd,
} from "./mind";
import { Avatar, AvatarPicker, AvatarField } from "./avatar";
import { Bubble } from "./bubbles";
import { restoreFonts } from "./fonts";
import { useState as state, useRef, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  ScanLine,
  ThumbsUp,
  FileText,
  Grid3X3,
  MapPin,
  Mars,
  Venus,
  UserRound,
  Pencil,
  MessageCircleMore,
  Star,
  Palette,
  Settings,
  Plus,
  Search,
  Phone,
  Heart,
  Music2,
  Image as Pic,
  Smile,
  Mic,
  Send,
  ChevronLeft,
  X,
  BookHeart,
  BookOpen,
  Sprout,
  NotebookPen,
  Sun,
  Play,
  MessageSquare,
  Camera,
  Trash2,
  PhoneOff,
  Info,
  MicOff,
  Volume2,
  VolumeX,
  Pin,
  ChevronRight,
  Upload,
} from "lucide-react";
import {
  db,
  save,
  subscribe,
  init,
  answer,
  separateMemory,
  composeFromRecords,
  gatewayQueue,
  imageQueue,
  stamp,
  clock,
  date,
  key,
  setKey,
  wait,
  photo,
  warn,
  type Person,
  type Message,
} from "./store";
import { duration, useListening } from "./listening";
import cat from "./cat.webp";
import "./style.css";
import "./profile.css";
import "./journal.css";
import "./motion.css";
import "./voice.css";
import { ListenTogether, MiniPlayer } from "./ListenTogether";
import { styles, isSwing, flags, customStyles, paperClass } from "./looks";
import { Studio } from "./studio";
import { Sidebar, sharedLinks, useSidebar, dayTitle } from "./Sidebar";
import { cardFor, ownerOf, cardId, tagsOf, type CardData } from "./cards";
import { GlassLens } from "./GlassLens";
import { ScoreCard, type Reasoning } from "./ScoreCard";
import "./glass.css";
import "./swing.css";

function Button({
  title,
  click,
  children,
  cls = "",
}: {
  title: string;
  click: () => void;
  children: ReactNode;
  cls?: string;
}) {
  return (
    <button className={cls} title={title} aria-label={title} onClick={click}>
      {children}
    </button>
  );
}
function UploadPic({
  children,
  done,
  max,
}: {
  children: ReactNode;
  done: (s: string) => void;
  max?: number;
}) {
  return (
    <label className="upload" title="选择图片">
      {children}
      <input
        hidden
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f)
            try {
              done(await photo(f, max));
            } catch {
              alert("无法读取图片，请换一张试试");
            }
        }}
      />
    </label>
  );
}
const pending = new Map<Person, AbortController>(),
  errors = new Map<Person, { message: string; auto: boolean }>();
let call: Person | undefined;
let callSession = 0;
let voiceRequest: AbortController | undefined;
let speak = (lines: string[]) => {};
function App() {
  const initialTime = useRef(db.people[0].messages.at(-1)?.t ?? 0);
  const sendIcon = useRef<HTMLButtonElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const [, update] = state(0),
    refresh = () => update((n) => n + 1);
  subscribe(refresh);
  const id = 0;
  const [panel, setPanel] = state(""),
    [sideTarget, setSideTarget] = state(""),
    [profile, visit] = state<number | null>(null),
    [mindTab, setMindTab] = state(""),
    [extras, expand] = state(false),
    [draft, write] = state<Record<number, string>>({}),
    [emojis, toggle] = state(false),
    [zoom, view] = state(""),
    [chosen, choose] = state<Message>(),
    [shotStart, setShotStart] = state<Message>(),
    [notice, notify] = state("");
  const scroll = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    timer = useRef(0);
  const p = db.people[id];
  const l = db.look;
  const swing = isSwing(l);
  const music = useListening(toast);
  const [composition, setComposition] = state<{
    since: number;
    open?: boolean;
    result?: Reasoning;
  }>();
  const sidebar = useSidebar();
  const menuOwner = panel === "角色中心" ? 0 : -1;
  const inPlayer = panel === "一起听歌";
  const inCall = panel === "语音通话";
  const sideProfile = !!sideTarget && !panel && profile !== null;
  const archiveDate = panel === "当日聊天" ? sideTarget : "";
  const dailyMessages = archiveDate ? p.messages.filter(m => ymd(m.t) === archiveDate) : [];
  const sidePage = sideProfile || (!!sideTarget && !!panel && !inPlayer && !inCall && panel !== "搜索聊天记录");
  function open(name: string) {
    if (!name) setSideTarget("");
    setPanel(name === "设置" ? "API 与模型设置" : name);
  }
  // Keep inputs, calls and actions that need a user gesture synchronous.
  function openSidebarPage(target: string) {
    const show = () => {
      if (sideProfile) visit(null);
      setSideTarget(target);
      navigate(target);
    };
    if (
      swing && document.startViewTransition &&
      target !== "语音通话" && target !== "一起听歌" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      document.startViewTransition(() => flushSync(show));
    } else show();
  }
  function backToMenu() {
    if (sideProfile) visit(null);
    open("");
    if (!sidebar.wide || !sidebar.visible) sidebar.show(true);
  }
  useEffect(() => {
    if (!sidePage || zoom || (profile !== null && !sideProfile)) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) backToMenu();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [sidePage, zoom, profile, sidebar.wide, sidebar.visible, archiveDate]);
  useEffect(() => {
    const vv = window.visualViewport;
    const resize = () => {
      document.documentElement.style.setProperty(
        "--vh",
        (vv?.height || window.innerHeight) + "px",
      );
      const el = scroll.current;
      if (el && document.activeElement === input.current)
        el.scrollTop = el.scrollHeight;
    };
    resize();
    vv?.addEventListener("resize", resize);
    return () => vv?.removeEventListener("resize", resize);
  }, []);
  function toast(t: string) {
    notify(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(""), 2500);
  }
  useEffect(() => {
    function check() {
      if (document.hidden || call || warn) return;
      if (db.mind.lastDay !== ymd()) {
        maintain(db);
        save();
      }
      const hour = new Date().getHours();
      if (db.mind.quiet && (hour >= 23 || hour < 8)) return;
      const q = p;
      if (
        q.auto &&
        Date.now() - q.last >= q.auto * 60000 &&
        !pending.has(q) &&
        !errors.has(q)
      )
        reply(q, true);
    }
    const interval = setInterval(check, 10000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [
    p,
    p.messages.length,
    music.joined,
    emojis,
    pending.has(p),
    errors.get(p),
    l.bonLeft,
    l.bonRight,
  ]);
  useEffect(() => {
    const log = scroll.current;
    if (!emojis || !log) return;
    const resize = new ResizeObserver(() => { log.scrollTop = log.scrollHeight; });
    resize.observe(log);
    return () => resize.disconnect();
  }, [emojis]);
  function add(q: Person, m: Message) {
    m.t = Math.max(m.t, (q.messages.at(-1)?.t || 0) + 1, q.last + 1);
    while (db.mind.hidden.includes(m.t)) m.t++;
    q.messages.push(m);
    if (m.me) {
      observe(db, m);
      if (db.mind.gateway) gatewayQueue.add(m.t);
      else if (m.img && db.pool.enabled && hasBinding(db.pool, "vision"))
        imageQueue.add(m.t);
    }
    if (q.messages.length >= 100 && q.messages.at(-100)!.t > db.mind.through)
      maintain(db, m.t);
    q.last = m.t;

    save();
  }
  async function reply(q: Person, auto = false) {
    pending.get(q)?.abort();
    const job = new AbortController();
    const voice = call === q;
    if (voice) voiceRequest = job;
    const session = callSession;
    const cancelled = () => {
      if (job.signal.aborted) return true;
      if (voice && (call !== q || callSession !== session)) return true;
      if (!auto) return false;
      const hour = new Date().getHours();
      return (
        document.hidden ||
        !!call ||
        !q.auto ||
        !!warn ||
        (db.mind.quiet && (hour >= 23 || hour < 8))
      );
    };
    pending.set(q, job);
    setComposition(db.endpoint && !voice ? { since: Date.now() } : undefined);
    errors.delete(q);
    q.last = Math.max(q.last, Date.now());
    refresh();
    try {
      await wait(voice ? 200 : Math.max(750, db.delay));
      if (cancelled()) return;
      const source = q.messages.at(-1);
      const reason = auto ? care(db) : undefined;
      const composeStart = Date.now();
      const { lines, memory, reasoning, transfer, returnTransfer, reaction, spaceAction } = await answer(
        q,
        auto,
        job.signal,
        music.nowPlaying(),
        voice,
      );
      const composeMs = Date.now() - composeStart;
      if (cancelled()) return;
      const score = reasoning ? { text: reasoning, ms: composeMs } : undefined;
      // Carry a manual fold across the handoff from waiting to the first reply.
      setComposition((current) => current && score ? { ...current, result: score } : undefined);
      if (spaceAction) {
        const update = commitCoupleAction(spaceAction.snapshot, spaceAction.tool);
        if (update) toast(update);
      }
      if (memory && source && !auto) consider(db, source, memory);
      if (source && !auto)
        void separateMemory(source, job.signal).catch(() => {
          if (!job.signal.aborted) toast("独立记忆提取失败，聊天已保留");
        });
      // Settle only the current burst after a successful, uncancelled reply.
      if (!auto && !voice) {
        for (let i = q.messages.length - 1; i >= 0 && q.messages[i].me; i--) {
          const m = q.messages[i];
          if (m.transfer)
            settle(m, m === source && returnTransfer ? "returned" : "received");
        }
      }
      if (transfer)
        add(q, { t: Date.now(), text: transferText(transfer), transfer, replyTo: source?.t });
      for (const [index, text] of lines.entries()) {
        if (index)
          await wait(voice ? 100 : db.delay + Math.min(text.length * 30, 1200));
        if (cancelled()) return;
        add(q, {
          text,
          t: Date.now(),
          replyTo: !auto ? source?.t : undefined,
          ...(!index && score ? { reasoning: score } : {}),
          care: reason && {
            label: reason.label,
            source: reason.source,
            factId: reason.factId,
          },
        });
      }
      if (reaction && !voice) {
        await wait(Math.min(800, db.delay));
        if (!cancelled() && !call && availableReactions(db.reactions).includes(reaction))
          add(q, {
            text: "[表情包] " + reaction.name,
            reactionId: reaction.id,
            t: Date.now(),
            replyTo: !auto ? source?.t : undefined,
          });
      }
      if (voice) speak(lines);
    } catch (e) {
      if (!cancelled())
        errors.set(q, {
          auto,
          message:
            e instanceof TypeError
              ? "无法连接，请检查网络及接口跨域权限"
              : String(e).replace("Error: ", ""),
        });
    } finally {
      if (voiceRequest === job) voiceRequest = undefined;
      if (pending.get(q) === job) {
        pending.delete(q);
        refresh();
      }
    }
  }
  function send(
    s = draft[id] || "",
    attachment?: Pick<Message, "img" | "transfer" | "reactionId">,
  ) {
    const text = s.trim();
    if (!text) return;
    if (!swing && !attachment && !call && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const plane = sendIcon.current?.querySelector("svg");
      plane?.getAnimations().forEach(a=>a.cancel());
      plane?.animate([
        {transform:"translate(0,0)",opacity:1},
        {transform:"translate(-2px,2px) scale(.92)",opacity:1,offset:.16},
        {transform:"translate(12px,-12px) scale(.7)",opacity:0,offset:.47},
        {transform:"translate(-8px,8px) scale(.7)",opacity:0,offset:.48},
        {transform:"translate(1px,-1px) scale(1.06)",opacity:1,offset:.81},
        {transform:"translate(0,0)",opacity:1}
      ],{duration:375,easing:"ease-out"});
    }
    if (!attachment && !call) {
      write((d) => ({ ...d, [id]: "" }));
      toggle(false);
    }
    // Only a pending burst or an explicit retry may carry an unsent photo.
    if (!pending.has(p) || attachment?.img || /^(请)?(忘掉|忘记|别再记着)/.test(text))
      imageQueue.clear();
    if (errors.has(p)) gatewayQueue.clear();
    add(p, { text, ...attachment, me: true, t: Date.now() });
    reply(p);
  }
  async function sendPhoto(field: HTMLInputElement) {
    const file = field.files?.[0];
    field.value = "";
    if (!file) return;
    expand(false);
    try {
      send("[图片]", { img: await photo(file) });
    } catch {
      toast("无法读取图片");
    }
  }
  function saveMemo(text: string, shared: boolean, source?: number) {
    if (!text.trim()) return;
    if (!remember(db, { ...fact(text, "long_term", source), shared })) {
      toast("这条记忆已经存在");
      return;
    }
    save();
    toast(shared ? "已加入共同回忆" : "已加入长期记忆");
  }
  function screenshot(start?: Message) {
    setShotStart(start);
    expand(false);
    open("他的视角");
  }
  function navigate(target: string) {
    expand(false);
    toggle(false);
    if (target === "当前聊天") {
      open("");
      if (sidebar.drawer) sidebar.show(false);
      requestAnimationFrame(() => {
        const log = scroll.current;
        if (log) log.scrollTop = log.scrollHeight;
      });
      return;
    }
    sidebar.setDrawer(false);
    if (sidePage) setSideTarget(target);
    if (target === "语音通话") music.audio.pause();
    if (target === "他的视角") return screenshot();
    if (["世界书", "成长与历史", "生活与情绪", "日记本", "人格与记忆"].includes(target)) {
      setMindTab(target === "人格与记忆" ? "" : target);
      open("人格与记忆");
    } else open(target);
  }
  function chatLine(
    m: Message,
    previous: Message | undefined,
    reverse: boolean,
    j?: number,
    archived = false,
  ) {
    const reaction = m.reactionId && db.reactions.items.find(r => r.id === m.reactionId);
    const mine = reverse !== !!m.me;
    return (
      <div key={m.t}>
        {!archived && swing && l.stamp && (!previous || ymd(m.t) !== ymd(previous.t)) && ymd(m.t) !== ymd() && (
          <center className="time">{date(m.t)}</center>
        )}
        {!swing && l.stamp && (!previous || m.t - previous.t > 300000) && (
          <center className="time">
            <span>♡</span>{" "}
            {new Date().toDateString() === new Date(m.t).toDateString()
              ? "今天"
              : date(m.t)}
            　{clock(m.t)} <span>♡</span>
          </center>
        )}
        {!reverse && !m.me && m.reasoning && (
          <ScoreCard
            data={m.reasoning}
            defaultOpen={db.autoExpandScore}
            initialOverride={composition?.result === m.reasoning ? composition.open : undefined}
          />
        )}
        <div
          id={reverse || archived ? undefined : "msg-" + j}
          className={
            "msg " + (!reverse && m.t>initialTime.current ? "incoming " : "") +
            (mine ? "mine" : "") +
            (l.group &&
            previous &&
            !!previous.me === !!m.me &&
            m.t - previous.t < 300000
              ? " follow"
              : "")
          }
        >
          <Avatar owner={m.me ? -1 : id} size={43} onProfile={visit} />
          {m.transfer ? (
            <TransferCard
              value={m.transfer}
              mine={mine}
              show={reverse || archived ? undefined : () => {
                choose(m);
                open("转账详情");
              }}
            />
          ) : reaction ? (
            <ReactionArt item={reaction} label={m.text} />
          ) : m.img ? (
            <button
              aria-label="查看图片"
              className="photo"
              onClick={() => view(m.img!)}
            >
              <img src={m.img} />
            </button>
          ) : m.song ? (
            <button
              className="song"
              onClick={() => {
                music.play(0);
                open("一起听歌");
              }}
            >
              <Art src={music.tracks[0].cover?.src ?? "@3"} />
              <div>
                <strong>海风来信</strong>
                <small>ESE 音乐 · 纯音乐</small>
              </div>
              <span>
                <Play size={16} fill="currentColor" />
              </span>
            </button>
          ) : (
            <Bubble
              mine={mine}
              text={m.text}
              onClick={archived ? undefined : () => {
                choose(m);
                open("这条消息");
              }}
            />
          )}
          {swing && l.stamp && <time className="messageTime">{clock(m.t)}</time>}
        </div>
      </div>
    );
  }
  return (
    <main
      className={"chatting stationery " + flags(l)}
      style={styles(l)}
      data-liquid={db.liquidGlass || undefined}
    >
      <style>{customStyles(l.css)}</style>
      {db.liquidGlass && <GlassLens />}
      {sidebar.visible && (
        <Sidebar
          drawer={sidebar.drawer}
          offsets={sidebar.offsets}
          settings={sidebar.settings}
          setSettings={sidebar.setSettings}
          read={(key) => {
            if (sideProfile) visit(null);
            sidebar.setDrawer(false);
            expand(false);
            toggle(false);
            setSideTarget(key);
            open("当日聊天");
          }}
          inactive={(!!panel && !sidePage) || (profile !== null && !sideProfile) || !!zoom}
          current={sideTarget || "当前聊天"}
          close={() => sidebar.show(false)}
          navigate={openSidebarPage}
          profile={(owner) => {
            sidebar.setDrawer(false);
            expand(false);
            setPanel("");
            setSideTarget(owner === -1 ? "我的资料" : "角色资料");
            visit(owner);
          }}
        />
      )}
      <article
        inert={inPlayer || inCall || sidebar.drawer || sidePage}
        style={sidePage ? { display: "none" } : undefined}
        onPointerDown={(event) => {
          if (extras && !(event.target as Element).closest(".toolAnchor"))
            expand(false);
        }}
      >
        <div className={paperClass(l.wall)} />
        <div className="pet" aria-hidden="true" />
        <header className="top">
          {sidebar.button}
          <ChatIdentity partner={p} signature={cardFor(id).signature} />
          <Button title="搜索聊天记录" cls="chatSearch" click={() => navigate("搜索聊天记录")}>
            <Search />
          </Button>
          <div className="lace" />
          <div className="ribbon" aria-hidden="true" />
        </header>
        {music.joined && (
          <MiniPlayer music={music} expand={() => open("一起听歌")} />
        )}
        <section
          className="log"
          ref={scroll}
          style={{ fontFamily: db.font, fontSize: db.size }}
        >
          {!p.messages.length && <center>你们已经是好友了，开始聊天吧</center>}
          {p.messages.map((m, j) => chatLine(m, p.messages[j - 1], false, j))}
          {pending.has(p) &&
            (composition && !composition.result ? (
              <ScoreCard
                key={composition.since}
                since={composition.since}
                defaultOpen={db.autoExpandScore}
                onToggle={(open) => setComposition({ ...composition, open })}
              />
            ) : (
              <div className="typing" role="status" aria-label="对方正在输入"><i/><i/><i/></div>
            ))}
          {errors.has(p) && (
            <center>
              {errors.get(p)?.message}{" "}
              <button onClick={() => reply(p, !!errors.get(p)?.auto)}>
                重试
              </button>{" "}
              <button onClick={() => open("设置")}>设置</button>
            </center>
          )}
        </section>
        <div className="compose">
          <div className="lace" />
          {emojis && (
            <ReactionTray
              insert={(x) => write({ ...draft, [id]: (draft[id] || "") + x })}
              sendSticker={(item) => {
                toggle(false);
                send("[表情包] " + item.name, { reactionId: item.id });
              }}
            />
          )}
          <div className="entry">
            <div
              className="toolAnchor"
              onKeyDown={(event) => {
                if (event.key === "Escape" && extras) {
                  expand(false);
                  event.currentTarget.querySelector("button")?.focus();
                }
              }}
            >
              <button
                className="addTool"
                type="button"
                title="更多功能"
                aria-label="更多功能"
                aria-expanded={extras}
                aria-controls={extras ? "extraTools" : undefined}
                onClick={() => {
                  toggle(false);
                  expand(!extras);
                }}
              >
                <Plus />
              </button>
                <div
                  inert={!extras}
                  aria-hidden={!extras}
                  id="extraTools"
                  className="extraTools"
                  role="group"
                  aria-label="聊天工具"
                >
                  <label className="upload">
                    <Camera />
                    拍照
                    <input
                      hidden
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => sendPhoto(e.currentTarget)}
                    />
                  </label>
                  {([
                    ["语音输入", Mic],
                    ["他的视角", ScanLine],
                    ...sharedLinks,
                  ] as const).map(([title, Icon]) => (
                    <button
                      key={title}
                      onClick={() => navigate(title)}
                    >
                      <Icon />
                      {title}
                    </button>
                  ))}
                </div>
            </div>
            <div className="writeField">
              <textarea
                ref={input}
                style={{ fontFamily: db.font }}
                rows={1}
                placeholder="发消息…"
                onFocus={() => {
                  expand(false);
                  toggle(false);
                }}
                value={draft[id] || ""}
                onChange={(e) => write({ ...draft, [id]: e.target.value })}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <Button
                title="转账"
                click={() => {
                  expand(false);
                  toggle(false);
                  open("转账");
                }}
              >
                <ArrowLeftRight />
              </Button>
              <input
                ref={album}
                hidden
                type="file"
                accept="image/*"
                onChange={(e) => sendPhoto(e.currentTarget)}
              />
              <Button
                title="相册"
                click={() => {
                  expand(false);
                  toggle(false);
                  album.current?.click();
                }}
              >
                <Pic />
              </Button>
              <Button
                title="表情"
                click={() => {
                  expand(false);
                  toggle(!emojis);
                }}
              >
                <Smile />
              </Button>
            </div>
            <button
              ref={sendIcon}
              aria-label="发送"
              title="发送"
              className="primary send"
              onClick={() => {
                send();
                input.current?.focus();
              }}
            >
              {swing ? <ArrowRight size={22} /> : <Send size={20} />}
            </button>
          </div>
        </div>
      </article>
      {inPlayer && (
        <ListenTogether
          music={music}
          person={p}
          profile={visit}
          close={() => open("")}
          chat={() => { open(""); requestAnimationFrame(() => input.current?.focus()); }}
        />
      )}
      {inCall && (
        <Voice p={p} dictation={false} submit={send} close={() => open("")} />
      )}
      {panel === "搜索聊天记录" && (
        <Records
          p={p}
          close={sideTarget === "搜索聊天记录" ? backToMenu : () => open("")}
          jump={(i) => {
            open("");
            requestAnimationFrame(() => {
              const m = document.getElementById("msg-" + i);
              m?.scrollIntoView({ block: "center" });
              if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) m?.animate(
                [
                  { background: swing ? "#b6cae24d" : "#96d2ff7a" },
                  { background: "transparent" },
                ],
                1300,
              );
            });
          }}
        />
      )}
      {panel && panel !== "搜索聊天记录" && !inPlayer && !inCall && (
        <div
          className={sidePage ? "sideHost" : "shade"}
          onMouseDown={(e) => {
            if (!sidePage && e.target === e.currentTarget) open("");
          }}
        >
          <div
            className={
              "modal " +
              (panel === "转账" || panel === "转账详情"
                ? "remitModal"
                : archiveDate
                ? "archiveModal"
                : panel === "API 与模型设置"
                ? "modelModal"
                : panel === "他的视角"
                  ? "shotModal"
                  : panel === "美化中心"
                    ? "beauty"
                    : panel === "人格与记忆"
                      ? "mindModal"
                      : "")
            }
            key={panel + sideTarget}
            role={sidePage ? "region" : "dialog"}
            aria-label={archiveDate ? dayTitle(archiveDate) : sidePage ? sideTarget : undefined}
          >
            <header>
              {sidePage && (!sidebar.wide || !sidebar.visible) && (
                <Button title="返回侧边栏" click={backToMenu}><ChevronLeft /></Button>
              )}
              <h3>
                {sidePage && panel === "人格与记忆" && mindTab ? mindTab
                  : archiveDate
                    ? dayTitle(archiveDate)
                    : panel === "更多"
                      ? "聊天设置"
                      : panel}
              </h3>
              <div className="spacer" />
              <Button title="关闭" click={() => open("")}>
                <X />
              </Button>
            </header>
            <section
              className={archiveDate ? "log dailyLog" : "inside"}
              style={archiveDate ? { fontFamily: db.font, fontSize: db.size } : undefined}
            >
              {archiveDate && dailyMessages.map((m, i) =>
                chatLine(m, dailyMessages[i - 1], false, i, true)
              )}
              {(panel === "角色中心" || panel === "更多") && (
                <>
                  <div className="profileEntry">
                    <Avatar owner={menuOwner} plain />
                    <button onClick={() => visit(menuOwner)}>
                      <span className="grow">
                        <strong>{ownerOf(menuOwner).name}</strong>
                        <small>{menuOwner === 0 ? "角色资料" : "我的资料"}</small>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  </div>
                  <div className="options">
                    {(panel === "角色中心"
                      ? ([
                          ["角色人设", UserRound],
                          ["人格与记忆", BookHeart],
                          ["长期记忆", Pin],
                        ] as const)
                      : ([
                          ["美化中心", Palette],
                          ["我的人设", Pencil],
                          ["API 与模型设置", Settings],
                        ] as const)
                    ).map(([target, Icon]) => (
                      <button
                        key={target}
                        className="menu"
                        onClick={() => navigate(target)}
                      >
                        <Icon />
                        <span>{target}</span>
                        <span className="spacer" />
                        {target === "角色人设" && <small aria-hidden="true">主动消息</small>}
                        {target === "API 与模型设置" && (
                          <small>{db.endpoint ? db.model : "本地演示"}</small>
                        )}
                        <ChevronRight size={17} />
                      </button>
                    ))}
                  </div>
                  {panel === "角色中心" && (
                    <div className="roleLinks">
                      {([
                        ["世界书", BookOpen],
                        ["成长与历史", Sprout],
                        ["生活与情绪", Sun],
                        ["日记本", NotebookPen],
                      ] as const).map(([tab, Icon]) => (
                        <button className="soft" key={tab} onClick={() => navigate(tab)}>
                          <Icon size={17} />
                          {tab}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              {panel === "更多" && (
                <button
                  className="scorePreference"
                  role="switch"
                  aria-checked={db.autoExpandScore}
                  onClick={() => {
                    db.autoExpandScore = !db.autoExpandScore;
                    save();
                  }}
                >
                  <Music2 size={19} />
                  谱曲时自动展开
                  <span aria-hidden="true" />
                </button>
              )}
              {panel === "人格与记忆" && (
                <MindPanel
                  initialTab={mindTab}
                  focused={sidePage && !!mindTab}
                  invalidate={stopReplies}
                  p={p}
                  open={(target) => {
                    if (target.startsWith("继续聊：")) {
                      write({
                        ...draft,
                        [id]: "你上次说「" + target.slice(4) + "」，",
                      });
                      open("");
                      requestAnimationFrame(() => input.current?.focus());
                    } else open(target);
                  }}
                />
              )}
              {panel === "他的视角" && (
                <RecordShot
                  p={p}
                  start={shotStart}
                  renderLine={(m, prev) => chatLine(m, prev, true)}
                />
              )}
              {panel === "转账" && (
                <TransferForm send={(transfer) => {
                  open("");
                  send(transferText(transfer), { transfer });
                }} />
              )}
              {(panel === "这条消息" || panel === "转账详情") && chosen && (
                <>
                  {chosen.transfer ? (
                    <TransferDetail
                      message={chosen}
                      busy={pending.has(p)}
                      decide={(status) => {
                        if (chosen.me && (status !== "returned" || pending.has(p))) return;
                        if (!p.messages.includes(chosen) || !settle(chosen, status)) return;
                        if (chosen.me) {
                          gatewayQueue.delete(chosen.t);
                          if (chosen === p.messages.at(-1) && !errors.get(p)?.auto) errors.delete(p);
                        }
                        save();
                        open("");
                        toast(status === "received" ? "已收款" : "已退回");
                      }}
                    />
                  ) : <p>{chosen.text}</p>}
                  {chosen.care && <p>主动联系的缘由 · {chosen.care.label}</p>}
                  <button className="menu" onClick={() => screenshot(chosen)}>
                    <ScanLine />
                    从这里截取他的视角
                  </button>
                  {[false, true].map((b) => (
                    <button
                      key={+b}
                      className="menu"
                      onClick={() => {
                        saveMemo(
                          (chosen.me ? db.me.name : p.name) +
                            "：" +
                            chosen.text,
                          b,
                          chosen.t,
                        );
                        open("");
                      }}
                    >
                      {b ? <Heart /> : <Pin />}
                      {b ? "加入共同回忆" : "记入长期记忆"}
                    </button>
                  ))}
                  <button
                    className="menu"
                    onClick={() => {
                      stopReplies();
                      forgetSource(db, chosen);
                      save();
                      open("");
                    }}
                  >
                    <Trash2 />
                    删除消息
                  </button>
                </>
              )}
              {["我的人设", "角色人设", "角色资料"].includes(panel) && (
                <Profile
                  title={panel === "我的人设" ? "我的资料" : "角色资料"}
                  p={p}
                  done={() => open("")}
                />
              )}
              {panel === "美化中心" && <Studio />}
              {panel === "API 与模型设置" && (
                <ModelPanel
                  close={() => open("")}
                  beforeSave={stopReplies}
                  legacy={() => open("旧版网关连接")}
                />
              )}
              {panel === "旧版网关连接" && (
                <LegacyGatewayForm close={() => open("")} />
              )}
              {["长期记忆", "共同回忆", "情侣空间"].includes(panel) && (
                <Memories
                  p={p}
                  couple={panel === "情侣空间"}
                  shared={panel !== "长期记忆"}
                  add={saveMemo}
                  view={view}
                />
              )}
              {panel === "QQ 空间" && <Feed view={view} />}
              {panel === "语音输入" && (
                <Voice
                  p={p}
                  dictation
                  submit={(s) => {
                    write({
                      ...draft,
                      [id]: [draft[id], s].filter(Boolean).join(" "),
                    });
                    open("");
                  }}
                  close={() => open("")}
                />
              )}
            </section>
          </div>
        </div>
      )}
      {profile !== null && (
        <ProfilePage
          key={profile}
          owner={profile}
          inline={sideProfile}
          close={sideProfile ? backToMenu : () => visit(null)}
          view={view}
          chat={() => {
            open("");
            visit(null);
          }}
        />
      )}
      {zoom && (
        <button className="zoom" onClick={() => view("")}>
          {zoom.startsWith("@") ? <Art src={zoom} /> : <img src={zoom} />}
          <X />
        </button>
      )}
      {(notice || warn) && (
        <div
          role={warn ? "alert" : undefined}
          className="toast"
          style={{ pointerEvents: "none" }}
        >
          {warn || notice}
        </div>
      )}
    </main>
  );
}

function ChatIdentity({ partner, signature }: { partner: Person; signature: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, edit] = state("");
  const name = partner.nickname || partner.name;
  return (
    <>
      <button
        className="who chatIdentity"
        title="设置对方昵称"
        aria-label={`设置对方昵称，${name}，${signature}`}
        onClick={() => {
          edit(partner.nickname ?? "");
          dialog.current?.showModal();
        }}
      >
        <span><strong>{name}</strong><Pencil aria-hidden="true" /></span>
        <small>{signature.trim() || "暂无个性签名"}</small>
      </button>
      <dialog className="nicknameDialog" ref={dialog} aria-labelledby="nicknameTitle">
        <form onSubmit={(event) => {
          event.preventDefault();
          partner.nickname = draft.trim();
          save();
          dialog.current?.close();
        }}>
          <h3 id="nicknameTitle">设置对方昵称</h3>
          <p>{partner.name} · {signature.trim() || "暂无个性签名"}</p>
          <input
            aria-label="对方昵称"
            placeholder={partner.name}
            maxLength={24}
            value={draft}
            onChange={(event) => edit(event.target.value)}
          />
          <small>仅在本机聊天顶部显示，留空恢复原名。</small>
          <div className="row">
            <button type="button" onClick={() => dialog.current?.close()}>取消</button>
            <button className="primary" type="submit">保存</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Profile({
  owner,
  p,
  title,
  done,
}: {
  owner?: number;
  p: Person;
  title: string;
  done: (i?: number) => void;
}) {
  const [info, change] = state(() => cardFor(owner ?? -1));
  const me = title === "我的资料";
  const [persona, setPersona] = state(db.persona);
  const [q, edit] = state({
    ...p,
    ...(me ? db.me : {}),
  });
  return (
    <div className="form">
      <AvatarField owner={me ? -1 : 0} />
      <label>
        昵称
        <input
          value={q.name}
          maxLength={24}
          onChange={(e) => edit({ ...q, name: e.target.value })}
        />
      </label>
      {owner !== undefined && (
        <>
          <label>
            个性签名
            <input
              maxLength={80}
              value={info.signature}
              onChange={(e) => change({ ...info, signature: e.target.value })}
            />
          </label>
          <label>
            性别
            <select
              value={info.gender}
              onChange={(e) => change({ ...info, gender: e.target.value })}
            >
              <option value="">保密</option>
              <option>女</option>
              <option>男</option>
              <option>其他</option>
            </select>
          </label>
          <label>
            所在地
            <input
              value={info.location}
              maxLength={30}
              onChange={(e) => change({ ...info, location: e.target.value })}
            />
          </label>
          <label>
            标签
            <input
              value={info.tags}
              maxLength={60}
              placeholder="用逗号分隔，最多 8 个"
              onChange={(e) => change({ ...info, tags: e.target.value })}
            />
          </label>
        </>
      )}
      {me && (
        <label>
          我的人设
          <textarea
            rows={4}
            placeholder="希望对方了解你的性格、喜好和彼此关系…"
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
          />
        </label>
      )}
      {!me && (
        <>
          <label>
            角色设定
            <textarea
              rows={4}
              value={q.bio}
              onChange={(e) => edit({ ...q, bio: e.target.value })}
            />
          </label>
          <label>
            空闲后主动发消息
            <select
              value={q.auto}
              onChange={(e) => edit({ ...q, auto: +e.target.value })}
            >
              {[0, 1, 10, 30, 60, 180, 360, 720, 1440].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " 分钟" : "关闭"}
                </option>
              ))}
            </select>
          </label>
          <p>
            仅页面在前台时生效。空闲达到设定时间后，对方可以主动聊天，开启情侣空间互动后也可以只发动态或留言。使用
            API 时可能产生费用。
          </p>
        </>
      )}
      <button
        className="primary"
        disabled={!q.name.trim()}
        onClick={() => {
          if (owner !== undefined) db.cards[owner] = info;
          const role = me ? "user" : "ai";
          setProfile(db, role, {
            ...getProfile(db, role),
            name: q.name,
            bio: me ? persona : q.bio,
          });
          if (!me) Object.assign(p, { auto: q.auto, last: Date.now() });
          save();
          done();
        }}
      >
        保存
      </button>
    </div>
  );
}
function stopReplies() {
  cancelCoupleActivity();
  cancelRoutes();
  for (const job of pending.values()) job.abort();
  errors.clear();
  pending.clear();
  gatewayQueue.clear();
  imageQueue.clear();
}
function LegacyGatewayForm({ close }: { close: () => void }) {
  const [issue, setIssue] = state("");
  const [url, setUrl] = state(db.mind.gateway ? db.endpoint : ""),
    [secret, setSecret] = state(key),
    [model, setModel] = state(db.mind.gateway ? db.model : ""),
    [delay, setDelay] = state(db.delay);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (url) {
          try {
            baseUrl(url);
          } catch (error) {
            setIssue((error as Error).message);
            return;
          }
          if (!model.trim() || !secret.trim()) {
            setIssue("请填写密钥和模型名称");
            return;
          }
        }
        stopReplies();
        db.pool.enabled = false;
        db.mind.gateway = !!url;
        db.endpoint = url.trim();
        db.model = model.trim();
        db.delay = delay;
        setKey(url ? secret.trim() : "");
        if (db.model && !db.models.includes(db.model))
          db.models.unshift(db.model);
        save();
        close();
      }}
    >
      <h4>旧版网关连接</h4>
      <p>仅兼容已有的聊天连接，保存后会暂停本机轮询链。不会同步网关模型库。</p>
      <p>
        填入自己的网关 /v1
        地址与有聊天、记忆读写权限的密钥。仅发送本轮文字，由网关加载人格和跨平台记忆。本机档案独立保存，主动关怀使用本机规则。
      </p>
      <label>
        OpenAI 兼容 API 地址
        <input
          type="url"
          placeholder="https://api.example.com/v1"
          required
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setSecret("");
          }}
        />
      </label>
      <label>
        API 密钥 · 仅当前页面有效
        <input
          type="password"
          autoComplete="off"
          placeholder="填写本次网关密钥"
          required
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
      </label>
      <label>
        模型名称
        <input
          required={!!url}
          placeholder="输入或选择模型"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        />
      </label>
      <div className="wrap">
        {db.models.map((m) => (
          <button
            className="soft"
            type="button"
            key={m}
            onClick={() => setModel(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <label>
        回复等待 · {(delay / 1000).toFixed(2)} 秒
        <input
          type="range"
          min="750"
          max="5000"
          step="50"
          value={delay}
          onChange={(e) => setDelay(+e.target.value)}
        />
      </label>
      {issue && <p role="alert">{issue}</p>}
      <button className="primary">保存设置</button>
    </form>
  );
}
function Memories({
  p,
  couple,
  shared,
  view,
  add,
}: {
  p: Person;
  couple: boolean;
  shared: boolean;
  view: (image: string) => void;
  add: (s: string, b: boolean) => void;
}) {
  const memories = useRef<HTMLHeadingElement>(null);
  const [s, type] = state("");
  const now = new Date(),
    today = new Date(Date.now() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  const notes = p.notes
    .filter((n) => n.shared === shared && active(n))
    .reverse();
  return (
    <div className="form">
      {couple && (
        <>
          <div className="love">
            <div className="row">
              <Avatar owner={-1} plain size={60} />
              <Heart fill="var(--accent)" color="var(--accent)" />
              <Avatar owner={0} plain size={60} />
            </div>
            <h3>
              {p.anniversary
                ? "在一起的第 " +
                  (1 +
                    (Date.parse(today) - Date.parse(p.anniversary)) /
                      86400000) +
                  " 天"
                : "我们的纪念日"}
            </h3>
            <input
              aria-label="纪念日"
              type="date"
              value={p.anniversary}
              max={today}
              onChange={(e) => {
                if (e.target.value <= today) {
                  p.anniversary = e.target.value;
                  save();
                }
              }}
            />
          </div>
          <CoupleFeed
            view={view}
            showMemories={() => memories.current?.scrollIntoView({ block: "start" })}
          />
          <h4 ref={memories}>共同回忆</h4>
        </>
      )}
      <div className="row">
        <input
          placeholder={shared ? "写下我们的故事…" : "让对方记住…"}
          value={s}
          onChange={(e) => type(e.target.value)}
        />
        <button
          className="primary"
          disabled={!s.trim()}
          onClick={() => {
            add(s, shared);
            type("");
          }}
        >
          添加
        </button>
      </div>
      {!couple && (
        <p>点击聊天气泡可手动收藏。可在「人格与记忆」查看原文、修订与归档。</p>
      )}
      {notes.map((n, i) => (
        <div className="note row" key={i}>
          <div className="grow">
            <time>
              {date(n.t)} · {clock(n.t)}
            </time>
            <div>{n.text}</div>
          </div>
          <Button
            title="遗忘并归档"
            click={() => {
              stopReplies();
              retire(db, n, "已遗忘", "手动移入归档");
              save();
            }}
          >
            <Trash2 size={17} />
          </Button>
        </div>
      ))}
      {!notes.length && <p>还没有记录</p>}
    </div>
  );
}
function Feed({ view, owner }: { view: (s: string) => void; owner?: number }) {
  const author = owner ?? -1,
    person = ownerOf(author),
    role = author >= 0;
  const posts = db.posts.filter((m) => owner === undefined || m.id === owner);
  const [s, type] = state(""),
    [pic, image] = state(""),
    [writing, setWriting] = state(false),
    [problem, setProblem] = state(""),
    [index, comment] = state(-1),
    [text, write] = state("");
  return (
    <div className="form">
      <div className="cover feedCover">
        <Art src={cardFor(author).cover} />
        <Avatar owner={author} plain={owner !== undefined} />
        <strong>{person.name} 的空间</strong>
      </div>
      {role && db.pool.enabled && !db.mind.gateway && (
        <>
          <button
            className="soft"
            disabled={writing || !!s.trim()}
            onClick={async () => {
              setWriting(true);
              setProblem("");
              try {
                type(
                  await composeFromRecords(
                    "space",
                    db.people[0].messages.slice(-12).map((m) => m.t),
                    "你是" +
                      person.name +
                      "，" +
                      db.people[0].bio +
                      "。根据对话写一条适合 QQ 空间的简短近况，不要泄露隐私",
                  ),
                );
              } catch (e) {
                setProblem(e instanceof Error ? e.message : "生成失败");
              } finally {
                setWriting(false);
              }
            }}
          >
            {writing ? "正在写…" : "让他写一条说说"}
          </button>
          <small>
            {problem ||
              "发送他的设定和最近 12 条可用文字，生成草稿后由你决定是否发布。"}
          </small>
        </>
      )}
      <textarea
        rows={2}
        disabled={writing}
        placeholder={role ? "为" + person.name + "写一条说说…" : "说点什么吧…"}
        value={s}
        onChange={(e) => type(e.target.value)}
      />
      <div className="row">
        <UploadPic done={image}>
          <Pic />
          照片
        </UploadPic>
        {pic && (
          <button onClick={() => image("")}>
            <img width="40" src={pic} />
            <X size={14} />
          </button>
        )}
        <span className="spacer" />
        <small>仅本机可见</small>
        <button
          className="primary"
          disabled={!s.trim() && !pic}
          onClick={() => {
            db.posts.unshift({
              id: author,
              t: Date.now(),
              text: s,
              img: pic,
              like: false,
              comments: [],
            });
            type("");
            image("");
            comment(-1);
            save();
          }}
        >
          {role ? "代角色发布" : "发布"}
        </button>
      </div>
      {!posts.length && <p>还没有说说</p>}
      {posts.map((m, i) => {
        const a = db.people[m.id] || db.me;
        return (
          <div className="post" key={m.t}>
            <div className="row">
              <Avatar owner={m.id} size={36} plain={owner !== undefined} />
              {a.name}
              <time>{stamp(m.t)}</time>
            </div>
            <div>{m.text}</div>
            {m.img && (
              <button onClick={() => view(m.img!)}>
                <img src={m.img} />
              </button>
            )}
            <div className="row">
              <button
                className="feedHeart"
                aria-pressed={m.like}
                onClick={(event) => {
                  if(!isSwing(db.look) && !m.like && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                    const target = event.currentTarget;
                    target.querySelector("svg")?.animate([
                      {transform:"scale(.78)"},{transform:"scale(1.35) rotate(-9deg)",offset:.42},
                      {transform:"scale(.96)",offset:.77},{transform:"scale(1)"}
                    ],{duration:390,easing:"ease-out"});
                    target.querySelectorAll("i").forEach((dot,i)=>{
                      const a = (i/7)*Math.PI*2, r = i%2 ? 18 : 24;
                      dot.animate([
                        {transform:"scale(.2)",opacity:0},
                        {transform:"translate("+Math.cos(a)*10+"px,"+Math.sin(a)*10+"px)",opacity:1,offset:.23},
                        {transform:"translate("+Math.cos(a)*r+"px,"+Math.sin(a)*r+"px) scale(.3)",opacity:0}
                      ],{duration:420,delay:i%2*35,easing:"cubic-bezier(.18,.74,.24,1)"});
                    });
                  }
                  m.like = !m.like;
                  save();
                }}
              >
                <span className="heartIcon"><Heart size={18} fill={m.like ? "currentColor" : "none"} />{Array.from({length:7},(_,idx)=><i key={idx}/>)}</span>
                {m.like ? "已赞" : "点赞"}
              </button>
              <button
                onClick={() => {
                  comment(index === i ? -1 : i);
                  write("");
                }}
              >
                <MessageSquare size={18} />
                评论
              </button>
              <span className="spacer" />
              <Button
                title="删除说说"
                click={() => {
                  db.posts.splice(db.posts.indexOf(m), 1);
                  comment(-1);
                  save();
                }}
              >
                <Trash2 size={16} />
              </Button>
            </div>
            {m.comments.map((x, j) => (
              <div key={j}>
                {db.me.name}：{x}
              </div>
            ))}
            {index === i && (
              <div className="row writeComment">
                <input
                  placeholder="写评论…"
                  value={text}
                  onChange={(e) => write(e.target.value)}
                />
                <button
                  disabled={!text.trim()}
                  onClick={() => {
                    m.comments.push(text);
                    write("");
                    comment(-1);
                    save();
                  }}
                >
                  提交
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Voice({
  p,
  dictation,
  submit,
  close,
}: {
  p: Person;
  dictation: boolean;
  submit: (s: string) => void;
  close: () => void;
}) {
  const Rec =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;
  const [seconds, tick] = state(0),
    [listening, listen] = state(false),
    [tip, hint] = state(""),
    [text, type] = state(""),
    [mute, silence] = state(false);
  const rec = useRef<any>(null);
  const [caption, setCaption] = state("");
  const [help, showHelp] = state(false);
  const [speaking, setSpeaking] = state(false);
  const dialog = useRef<HTMLDivElement>(null);
  const sentInCall = useRef(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    if (!dictation) {
      call = p;
      callSession++;
      dialog.current?.focus({ preventScroll: true });
    }
    const start = Date.now();
    const elapsed = () => Math.max(0, Math.floor((Date.now() - start) / 1000));
    const t = setInterval(() => tick(elapsed()), 1000);
    return () => {
      call = undefined;
      clearInterval(t);
      if (!dictation) {
        voiceRequest?.abort();
        p.calls.unshift({ t: start, seconds: elapsed(), fromMe: true });
        save();
      }
      if (rec.current) {
        rec.current.onresult = rec.current.onerror = rec.current.onend = null;
        rec.current.abort();
      }
      utterance.current = null;
      window.speechSynthesis?.cancel();
      speak = () => {};
    };
  }, []);
  function stopSpeaking() {
    utterance.current = null;
    setSpeaking(false);
    window.speechSynthesis?.cancel();
  }
  function sendTurn(value: string) {
    if (!value.trim()) return;
    if (!dictation) {
      stopSpeaking();
      sentInCall.current = true;
      setCaption("");
      hint("");
      showHelp(false);
    }
    submit(value);
  }
  speak = (lines) => {
    setCaption(lines.join("\n"));
    if (!mute && !listening && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(lines.join("。"));
      u.lang = "zh-CN";
      utterance.current = u;
      u.onstart = () => {
        if (utterance.current === u) setSpeaking(true);
      };
      u.onend = u.onerror = () => {
        if (utterance.current === u) setSpeaking(false);
      };
      speechSynthesis.speak(u);
    }
  };
  function start() {
    if (listening) {
      rec.current.stop();
      return;
    }
    stopSpeaking();
    showHelp(false);
    try {
      const r = (rec.current = new Rec());
      r.lang = "zh-CN";
      r.onresult = (e: any) => sendTurn(e.results[0][0].transcript);
      r.onend = () => listen(false);
      r.onerror = (e: any) =>
        hint(
          e.error === "no-speech"
            ? "没有听清，请再说一次"
            : e.error === "not-allowed"
              ? "没有麦克风权限，可以用文字继续"
              : "语音识别失败，请重试或使用文字输入",
        );
      r.start();
      listen(true);
      hint("");
    } catch {
      hint("无法启动麦克风");
    }
  }
  if (!dictation) {
    const waiting = voiceRequest && pending.get(p) === voiceRequest;
    const error = errors.get(p);
    const status =
      tip ||
      (listening
        ? "正在听你说…"
        : waiting
          ? "正在思考…"
          : error && sentInCall.current
            ? error.message
            : caption);
    const clockText =
      (seconds >= 3600
        ? String(Math.floor(seconds / 3600)).padStart(2, "0") + ":"
        : "") + duration(seconds % 3600);
    const wave = (
      <span className="callWave" aria-hidden="true">
        {[3, 7, 12, 6, 17, 10, 5, 9, 4].map((h, i) => (
          <i key={i} style={{ height: h, animationDelay: -i * 0.19 + "s" }} />
        ))}
      </span>
    );
    return (
      <div className="shade callStage">
        <div
          className="voiceCall"
          role="dialog"
          aria-label="语音通话"
          aria-modal="true"
          ref={dialog}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape" && help) showHelp(false);
          }}
        >
          <div className="callLayout" onClick={() => showHelp(false)}>
            <div className="callTitle">
              <Phone size={16} />
              语音通话
              <button
                type="button"
                aria-label="通话说明"
                aria-expanded={help}
                onClick={(e) => {
                  e.stopPropagation();
                  showHelp(!help);
                }}
              >
                {help ? <X size={22} /> : <Info size={21} />}
              </button>
              {help && (
                <p role="note">
                  点「说话」说一句，停顿或点「结束」后，识别结果会自动发送。语音识别可能使用浏览器厂商的网络服务。
                  <br />
                  「朗读」控制对方回复的声音。文字和语音识别结果会进入聊天记录，挂断后保留通话时长。
                </p>
              )}
            </div>
            <div className="callIdentity" data-active={listening || speaking}>
              <div className="callPortrait">
                <Avatar owner={0} plain size={128} />
                <i aria-hidden="true" />
              </div>
              <strong>{p.name}</strong>
              <div className="callClock">
                {wave}
                <time>{clockText}</time>
                {wave}
              </div>
            </div>
            <div className="callCaption" role="status">
              <div key={status || "idle"}>
                {status ||
                  (Rec
                    ? "轻点麦克风，说句话吧"
                    : "当前浏览器不支持语音识别，可用文字通话")}
                {listening && <small>语音识别可能联网，识别后自动发送</small>}
              </div>
            </div>
            <div className="callActions">
              <button
                type="button"
                aria-label="切换朗读"
                aria-pressed={!mute && !!window.speechSynthesis}
                disabled={!window.speechSynthesis}
                onClick={() => {
                  stopSpeaking();
                  silence(!mute);
                }}
              >
                <span>
                  {mute || !window.speechSynthesis ? <VolumeX /> : <Volume2 />}
                </span>
                {!window.speechSynthesis
                  ? "不支持朗读"
                  : mute
                    ? "已静音"
                    : "朗读"}
              </button>
              <button type="button" className="callEnd" onClick={close}>
                <span>
                  <Phone fill="currentColor" />
                </span>
                挂断
              </button>
              <button
                type="button"
                disabled={!Rec}
                aria-pressed={listening}
                aria-description="识别后自动发送，语音识别可能使用网络服务"
                onClick={start}
              >
                <span>{Rec ? <Mic /> : <MicOff />}</span>
                {listening ? "结束" : "说话"}
              </button>
            </div>
            <form
              className="callText"
              onSubmit={(e) => {
                e.preventDefault();
                if (!text.trim() || listening) return;
                sendTurn(text);
                type("");
              }}
            >
              <input
                aria-label="通话文字"
                placeholder="文字输入…"
                autoComplete="off"
                value={text}
                onChange={(e) => type(e.target.value)}
              />
              <button
                type="submit"
                disabled={!text.trim() || listening}
                aria-label="发送文字"
                title="发送文字"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="form player">
      <Avatar owner={0} plain size={90} />
      <strong>{p.name}</strong>
      <p>
        {tip ||
          (!Rec
            ? "浏览器不支持语音识别，请使用文字输入。"
            : "点麦克风说一句，识别后填入输入框。语音识别可能使用浏览器厂商的网络服务。")}
      </p>
      <div className="row">
        {Rec && (
          <button className="primary" onClick={start}>
            <Mic />
            {listening ? "结束" : "说话"}
          </button>
        )}
        <Button title="挂断" cls="hang" click={close}>
          <PhoneOff />
        </Button>
      </div>
      <div className="row">
        <input
          placeholder="文字输入…"
          value={text}
          onChange={(e) => type(e.target.value)}
        />
        <button
          className="soft"
          disabled={!text.trim()}
          onClick={() => {
            submit(text);
            type("");
          }}
        >
          确定
        </button>
      </div>
    </div>
  );
}
init()
  .then(restoreFonts)
  .then(() =>
    createRoot(document.getElementById("root")!).render(
      <AvatarPicker>
        <App />
      </AvatarPicker>,
    ),
  );

if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  document.querySelector("link[rel=manifest]")
) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => console.info("离线缓存不可用"));
}

function Art({ src }: { src: string }) {
  if (src === "@cat" || !src.startsWith("@"))
    return <img className="art" src={src === "@cat" ? cat : src} alt="" />;
  const n = Number(src.slice(1));
  return (
    <span className="art">
      <span
        className="albumTile"
        style={{
          backgroundPosition:
            (n % 2) * 100 + "% " + Math.floor(n / 2) * 100 + "%",
        }}
      />
    </span>
  );
}
function ProfilePage({
  owner,
  inline,
  close,
  view,
  chat,
}: {
  owner: number;
  inline: boolean;
  close: () => void;
  view: (s: string) => void;
  chat: () => void;
}) {
  const [page, setPage] = state("个人资料");
  const me = owner === -1,
    person = ownerOf(owner),
    card = cardFor(owner);
  const tags = tagsOf(card.tags);
  const complete = [
    person.name,
    person.face,
    card.signature.trim(),
    card.gender,
    card.location.trim(),
    tags.length,
    card.cover,
    card.photos.length,
  ].filter(Boolean).length;
  const percent = Math.round((complete / 8) * 100);
  const count = db.posts.filter((m) => m.id === owner).length;
  const list = useRef<HTMLDivElement>(null);
  const back = () => (page === "个人资料" ? close() : setPage("个人资料"));
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [page]);
  function patch(changes: Partial<CardData>) {
    db.cards[owner] = { ...cardFor(owner), ...changes };
    save();
  }
  const photos = (all: boolean) => (
    <div className="pictureGrid">
      {(all ? card.photos : card.photos.slice(0, 3)).map((item, i) => (
        <div className="pictureCell" key={i}>
          <Button title={"查看照片 " + (i + 1)} click={() => view(item)}>
            <Art src={item} />
          </Button>
          {all && (
            <Button
              cls="removePhoto"
              title={"移除照片 " + (i + 1)}
              click={() =>
                patch({ photos: card.photos.filter((_, j) => j !== i) })
              }
            >
              <X size={16} />
            </Button>
          )}
        </div>
      ))}
      {card.photos.length < 9 && (all || !card.photos.length) && (
        <UploadPic
          max={1000}
          done={(s) =>
            patch({ photos: [...cardFor(owner).photos, s].slice(0, 9) })
          }
        >
          <Plus />
          <span>添加照片</span>
        </UploadPic>
      )}
    </div>
  );
  const edit = () => setPage("编辑资料");
  return (
    <div
      className={inline ? "sideHost" : "shade profileShade"}
      onMouseDown={(e) => {
        if (!inline && e.target === e.currentTarget) close();
      }}
    >
      <div
        className="profileWindow"
        role={inline ? "region" : "dialog"}
        aria-label={page}
        aria-modal={inline ? undefined : true}
        ref={list}
      >
        {page === "个人资料" ? (
          <>
            <div className="profileBanner">
              <button
                className="bannerImage"
                aria-label="查看封面"
                onClick={() => view(card.cover)}
              >
                <Art src={card.cover} />
              </button>
              <div className="bannerTools">
                <Button title="返回" click={back}>
                  <ChevronLeft />
                </Button>
                <div className="spacer" />
                <Button title="更换封面" click={() => setPage("更换封面")}>
                  <Camera />
                </Button>
                <Button title="编辑资料" click={edit}>
                  <Settings />
                </Button>
              </div>
            </div>
            <div className="identity">
              <div className="idMain row">
                <Avatar owner={owner} size={82} plain />
                <div className="grow">
                  <h2>{person.name}</h2>
                  <small>ID　{cardId(owner)}</small>
                </div>
                <button
                  className={"likeCard " + (card.liked ? "liked" : "")}
                  aria-label="资料点赞"
                  aria-pressed={card.liked}
                  onClick={() => patch({ liked: !card.liked })}
                >
                  <ThumbsUp
                    size={22}
                    fill={card.liked ? "currentColor" : "none"}
                  />
                  <span>{Number(card.liked)}</span>
                </button>
              </div>
              <button className="detailLine" onClick={edit}>
                <span>{card.signature || "添加个性签名"}</span>
                <ChevronRight />
              </button>
              <button className="detailLine attributes" onClick={edit}>
                <span>
                  {card.gender === "女" ? (
                    <Venus color="#648ddd" />
                  ) : card.gender === "男" ? (
                    <Mars color="#439fff" />
                  ) : (
                    <UserRound />
                  )}
                  {card.gender || "保密"}
                  {card.location && (
                    <>
                      <em />
                      <MapPin />
                      {card.location}
                    </>
                  )}
                </span>
                <ChevronRight />
              </button>
              <button className="tags" onClick={edit}>
                {tags.length ? (
                  tags.map((tag, i) => <span key={i}>{tag}</span>)
                ) : (
                  <span>＋ 添加标签</span>
                )}
              </button>
            </div>
            {me && (
              <button className="profileRow progressRow" onClick={edit}>
                <FileText />
                资料完成度 {percent}%<span className="spacer" />
                <small>{percent < 100 ? "去完善" : "编辑资料"}</small>
                <ChevronRight />
              </button>
            )}
            <div className="spaceBlock">
              <button className="profileRow" onClick={() => setPage("QQ 空间")}>
                <Star />
                QQ 空间
                <span className="spacer" />
                <small>
                  {me ? "分享新鲜事" : count ? count + " 条说说" : "进入空间"}
                </small>
                <ChevronRight />
              </button>
              <button
                className="profileRow"
                onClick={() => setPage("精选照片")}
              >
                <Grid3X3 />
                精选照片
                <span className="spacer" />
                <small>{card.photos.length || ""}</small>
                <ChevronRight />
              </button>
              {photos(false)}
            </div>
            <div className="profileActions">
              {me ? (
                <button className="soft" onClick={edit}>
                  <Pencil size={17} />
                  编辑资料
                </button>
              ) : (
                <button className="primary" onClick={chat}>
                  <MessageCircleMore size={19} />
                  发消息
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <header className="subHead">
              <Button title="返回资料" click={back}>
                <ChevronLeft />
              </Button>
              <h3>{page}</h3>
              <Button title="关闭资料" click={close}>
                <X size={20} />
              </Button>
            </header>
            <div className="inside profileContent">
              {page === "编辑资料" && (
                <Profile
                  owner={owner}
                  title={me ? "我的资料" : "角色资料"}
                  p={db.people[owner] || db.people[0]}
                  done={back}
                />
              )}
              {page === "QQ 空间" && <Feed owner={owner} view={view} />}
              {page === "精选照片" && (
                <>
                  <p>最多展示 9 张照片，前三张显示在资料页。</p>
                  {photos(true)}
                </>
              )}
              {page === "更换封面" && (
                <div className="form">
                  <UploadPic
                    done={(cover) => {
                      patch({ cover });
                      back();
                    }}
                  >
                    <Upload />
                    上传本地封面
                  </UploadPic>
                  {["@0", "@1", "@2", "@3", "@cat"].map((cover, i) => (
                    <Button
                      key={cover}
                      cls="coverOption"
                      title={"使用封面 " + (i + 1)}
                      click={() => {
                        patch({ cover });
                        back();
                      }}
                    >
                      <Art src={cover} />
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
