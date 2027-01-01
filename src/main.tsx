import { CompanionSettings } from "./CompanionSettings";
import { useCompanion } from "./useCompanion";
import { Anniversary } from "./Anniversary";
import { CoupleBackdrop } from "./CoupleBackdrop";
import { RequestLogPanel } from "./RequestLogPanel";
import { useSwipeBack } from "./useSwipeBack";
import { cancelCoupleActivity, commitCoupleAction } from "./coupleActivity";
import { SystemSettings } from "./SystemSettings";
import { CoupleFeed } from "./CoupleFeed";
import { ReactionTray } from "./ReactionTray";
import { ReactionArt } from "./Kitten";
import { availableReactions } from "./reactions";
import { TransferCard, TransferDetail, TransferForm } from "./TransferCard";
import { settle, transferText } from "./transfer";
import { ModelPanel } from "./ModelPanel";
import { cancelRoutes, hasBinding } from "./routing";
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
  HandCoins,
  ScanLine,
  ThumbsUp,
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
  Headphones,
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
  wait,
  photo,
  warn,
  type Person,
  type Message,
} from "./store";
import { LinkedAvatars, useHeartPicker } from "./HeartLink";
import { duration, useListening, type Listening } from "./listening";
import cat from "./cat.webp";
import "./style.css";
import "./profile.css";
import "./journal.css";
import "./motion.css";
import { followKeyboard } from "./keyboard";
import "./voice.css";
import { ListenTogether, MiniPlayer } from "./ListenTogether";
import { styles, isSwing, flags, customStyles, paperClass } from "./looks";
import { UpdatePanel, restoreKeys, startUpdates } from "./updates";
import { Studio } from "./studio";
import { VoiceMessage, RecordingHint, useVoicePress } from "./VoiceMessage";
import { SearchPanel, McpPanel, prepareMcp } from "./NetworkTools";
import { ChatTools } from "./ChatTools";
import { Sidebar, useSidebar, dayTitle } from "./Sidebar";
import { SignaturePage } from "./SignaturePage";
import { cardFor, ownerOf, updateCard, type CardData } from "./cards";
import { GlassLens } from "./GlassLens";
import { ScoreCard, type Reasoning } from "./ScoreCard";
import "./glass.css";
import "./swing.css";
import "./spaces.css";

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
type PanelRoute = { panel: string; sideTarget: string; mindTab: string };

function App() {
  useEffect(startUpdates, []);
  const initialTime = useRef(db.people[0].messages.at(-1)?.t ?? 0);
  const sendIcon = useRef<HTMLButtonElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const [, update] = state(0),
    refresh = () => update((n) => n + 1);
  subscribe(refresh);
  const id = 0;
  const [panel, setPanel] = state(""),
    [parents, setParents] = state<PanelRoute[]>([]),
    [fromTools, setFromTools] = state(false),
    [sideTarget, setSideTarget] = state(""),
    [profile, visit] = state<number | null>(null),
    [signatureOwner, showSignatures] = state<number | null>(null),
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
  const companion = useCompanion(
    music,
    () => !!call || pending.has(p) || errors.has(p) || !!draft[id]?.trim(),
    text => add(p, { t: Date.now(), text, care: { label: "一起听歌" } }),
  );
  const [composition, setComposition] = state<{
    since: number;
    open?: boolean;
    result?: Reasoning;
  }>();
  const sidebar = useSidebar();
  const current = { panel, sideTarget, mindTab };
  const inPlayer = panel === "一起听歌";
  const inCall = panel === "语音通话";
  const sideProfile = !!sideTarget && !panel && profile !== null;
  const archiveDate = panel === "当日聊天" ? sideTarget : "";
  const dailyMessages = archiveDate ? p.messages.filter(m => ymd(m.t) === archiveDate) : [];
  const sidePage = sideProfile || (!!sideTarget && !!panel && !inPlayer && !inCall && panel !== "搜索聊天记录");
  function open(name: string, nested = false) {
    if (nested) setParents([...parents, current]);
    else {
      setParents([]);
      setFromTools(extras && !!name);
    }
    if (!name) {
      setSideTarget("");
      if (sidebar.wide && sidePage && sidebar.settings) {
        sidebar.offsets.archive = 0;
        sidebar.setSettings(false);
      }
    }
    setPanel(name === "设置" ? "API 与模型设置" : name);
  }
  // Keep inputs, calls and actions that need a user gesture synchronous.
  function openSidebarPage(target: string) {
    const show = () => {
      if (sideProfile) visit(null);
      setSideTarget(target);
      navigate(target, false);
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
    setParents([]);
    setFromTools(false);
    setSideTarget("");
    setPanel("");
    if (!sidebar.wide || !sidebar.visible) sidebar.show(true);
  }
  function backPanel() {
    const parent = parents.at(-1);
    if (parent) {
      setParents(parents.slice(0, -1));
      setPanel(parent.panel);
      setSideTarget(parent.sideTarget);
      setMindTab(parent.mindTab);
    } else if (sideTarget) backToMenu();
    else {
      open("");
      if (fromTools) expand(true);
    }
  }

  const swipeBack = useSwipeBack((target) => {
    if (zoom) return view("");
    if (extras) return expand(false);
    // Let an editor or dialog handle its own back action before leaving the page.
    const layer = target.closest("dialog[open], .modal, .reactionTray");
    const local = layer?.querySelector<HTMLButtonElement>("[data-swipe-back]");
    if (local) return local.click();
    if (layer instanceof HTMLDialogElement || inCall) return;
    if (panel) backPanel();
    else if (emojis) toggle(false);
  });

  useEffect(() => {
    if (!sidePage || zoom || (profile !== null && !sideProfile)) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) backPanel();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [sidePage, zoom, profile, sidebar.wide, sidebar.visible, archiveDate, parents]);
  useEffect(followKeyboard, []);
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
        q.name && db.endpoint && q.auto &&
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
    if (!log) return;
    const resize = new ResizeObserver(() => {
      if (emojis || document.activeElement === input.current)
        log.scrollTop = log.scrollHeight;
    });
    resize.observe(log);
    return () => resize.disconnect();
  }, [emojis]);
  function add(q: Person, m: Message) {
    m.t = Math.max(m.t, (q.messages.at(-1)?.t || 0) + 1, q.last + 1);
    while (db.mind.hidden.includes(m.t)) m.t++;
    q.messages.push(m);
    companion.remember(m);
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
        auto ? music.nowPlaying() : companion.context,
        voice,
        prepareMcp,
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
  const recording = useVoicePress(
    clip => send("[语音] " + clip.seconds + "″", { voiceClip: clip }),
    toast,
    !panel && !sidebar.drawer && !extras && profile === null && !zoom,
  );
  function send(
    s = draft[id] || "",
    attachment?: Pick<Message, "img" | "transfer" | "reactionId" | "voiceClip">,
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
    if (db.endpoint) reply(p);
    else toast("未连接聊天模型，未生成回复");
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
    open("他的视角", !!start);
  }
  function navigate(target: string, nested = false) {
    expand(false);
    toggle(false);
    sidebar.setDrawer(false);
    if (sidePage && nested) setSideTarget(target);
    if (target === "语音通话") music.pause();
    if (target === "他的视角") return screenshot();
    if (["世界书", "成长与历史", "生活与情绪", "日记本", "人格与记忆"].includes(target)) {
      setMindTab(target === "人格与记忆" ? "" : target);
      open("人格与记忆", nested);
    } else open(target, nested);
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
                open(m.transfer?.request ? "收款详情" : "转账详情");
              }}
            />
          ) : reaction ? (
            <ReactionArt item={reaction} label={m.text} />
          ) : m.voiceClip ? (
            <VoiceMessage clip={m.voiceClip} menu={archived || reverse ? undefined : () => {
              choose(m);
              open("这条消息");
            }} />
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
      ref={swipeBack}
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
          current={sideTarget}
          close={() => sidebar.show(false)}
          navigate={openSidebarPage}
          profile={(owner) => {
            sidebar.setDrawer(false);
            expand(false);
            setParents([]);
            setFromTools(false);
            setPanel("");
            setSideTarget(owner === -1 ? "我的资料" : "角色资料");
            visit(owner);
          }}
        />
      )}
      <article
        inert={inPlayer || inCall || sidebar.drawer || sidePage}
        style={sidePage ? { display: "none" } : undefined}
      >
        <div className={paperClass(l.wall)} />
        <div className="pet" aria-hidden="true" />
        <header className="top">
          {sidebar.button}
          <ChatIdentity partner={p} card={cardFor(id)} signatures={() => showSignatures(id)} />
          <Button title="搜索聊天记录" cls="chatSearch" click={() => navigate("搜索聊天记录")}>
            <Search />
          </Button>
          <Button title="一起听歌" cls="chatListen" click={() => navigate("一起听歌")}>
            <Headphones />
          </Button>
          <Button title="语音通话" cls="chatCall" click={() => navigate("语音通话")}>
            <Phone />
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
          {recording.status && <RecordingHint status={recording.status} />}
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
            <button
              className="addTool"
              type="button"
              title="更多功能"
              aria-label="更多功能"
              aria-haspopup="dialog"
              aria-expanded={extras}
              aria-controls="extraTools"
              onClick={() => {
                toggle(false);
                expand(!extras);
              }}
            >
              <Plus />
            </button>
            <div className="writeField">
              <textarea
                ref={input}
                {...recording.handlers}
                aria-label="发消息"
                enterKeyHint="enter"
                aria-description="长按录音，松开发送语音，上滑取消"
                style={{ fontFamily: db.font }}
                rows={1}
                placeholder="发消息…"
                onFocus={() => {
                  expand(false);
                  toggle(false);
                }}
                value={draft[id] || ""}
                onChange={(e) => write({ ...draft, [id]: e.target.value })}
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
              <Button title="收款" click={() => {
                expand(false);
                toggle(false);
                open("收款");
              }}>
                <HandCoins />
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
      <ChatTools
        open={extras}
        dismiss={() => expand(false)}
        navigate={navigate}
      />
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
        <Voice p={p} music={music} submit={send} close={() => open("")} />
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
        [...parents, current].map(renderPanel)
      )}
      {profile !== null && (
        <ProfilePage
          key={profile}
          owner={profile}
          inline={sideProfile}
          signatures={() => showSignatures(profile)}
          close={sideProfile ? backToMenu : () => visit(null)}
          view={view}
          chat={() => {
            open("");
            visit(null);
          }}
        />
      )}
      {signatureOwner !== null && (
        <SignaturePage owner={signatureOwner} close={() => showSignatures(null)} />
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

  function renderPanel({ panel, sideTarget, mindTab }: PanelRoute, depth: number) {
    const menuOwner = panel === "角色中心" ? 0 : -1;
    // Keep the previous form, tab and scroll position alive while a child is open.
    const hidden = depth < parents.length;
    return (
      <div
        key={depth + ":" + panel + ":" + sideTarget}
        style={hidden ? { display: "none" } : undefined}
        inert={hidden}
        className={sidePage ? "sideHost" : "shade"}
        onMouseDown={(e) => {
          if (!sidePage && e.target === e.currentTarget) open("");
        }}
      >
        <div
          className={
            "modal " +
            (["转账", "收款", "转账详情", "收款详情"].includes(panel)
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
          role={sidePage ? "region" : "dialog"}
          aria-label={archiveDate ? dayTitle(archiveDate) : sidePage ? sideTarget : undefined}
        >
          <header>
            {sidePage && (!sidebar.wide || !sidebar.visible) && (
              <Button title={depth ? "返回上一级" : "返回侧边栏"} click={backPanel}><ChevronLeft /></Button>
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
                      <strong>{ownerOf(menuOwner).name || (menuOwner === 0 ? "角色" : "我")}</strong>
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
                      onClick={() => navigate(target, true)}
                    >
                      <Icon />
                      <span>{target}</span>
                      <span className="spacer" />
                      {target === "API 与模型设置" && (
                        <small>{db.endpoint ? db.model : "未连接模型"}</small>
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
                      <button className="soft" key={tab} onClick={() => navigate(tab, true)}>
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
                  } else open(target, true);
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
            {(panel === "转账" || panel === "收款") && (
              <TransferForm request={panel === "收款"} send={(transfer) => {
                open("");
                send(transferText(transfer), { transfer });
              }} />
            )}
            {(panel === "这条消息" || panel === "转账详情" || panel === "收款详情") && chosen && (
              <>
                {chosen.transfer ? (
                  <TransferDetail
                    message={chosen}
                    busy={pending.has(p)}
                    decide={(status) => {
                      if (chosen.me && (status !== "returned" || pending.has(p))) return;
                      if (!p.messages.includes(chosen) || !settle(chosen, status, !!chosen.me)) return;
                      if (chosen.me) {
                        gatewayQueue.delete(chosen.t);
                        if (chosen === p.messages.at(-1) && !errors.get(p)?.auto) errors.delete(p);
                      }
                      save();
                      open("");
                      toast(chosen.transfer?.request ? "已撤回收款" : status === "received" ? "已收款" : "已退回");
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
                        (chosen.me ? db.me.name || "我" : p.name) +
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
            {panel === "联网搜索" && <SearchPanel />}
            {panel === "MCP 设置" && <McpPanel />}
            {panel === "AI 陪听设置" && <CompanionSettings />}
            {panel === "系统设置" && <SystemSettings person={p} />}
            {panel === "请求日志" && <RequestLogPanel />}
            {panel === "应用更新" && <UpdatePanel />}
            {panel === "API 与模型设置" && (
              <ModelPanel
                close={() => open("")}
                beforeSave={stopReplies}
              />
            )}
            {panel === "情侣空间" && <CoupleSpace p={p} view={view} />}
            {(panel === "长期记忆" || panel === "共同回忆") && (
              <Memories p={p} shared={panel === "共同回忆"} add={saveMemo} />
            )}
            {panel === "QQ 空间" && <Feed view={view} />}
          </section>
        </div>
      </div>
    );
  }
}

function ChatIdentity({ partner, card, signatures }: {
  partner: Person;
  card: CardData;
  signatures: () => void;
}) {
  const signature = card.signature.trim();
  const showSignature = !!(partner.name || partner.nickname || signature || card.signatureHistory?.length);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, edit] = state("");
  const name = partner.nickname || partner.name || "ESE";
  return (
    <>
      <div className="who chatIdentity">
        <button
          className="who identityName"
          title="设置对方昵称"
          aria-label={`设置对方昵称，${name}`}
          onClick={() => {
            edit(partner.nickname ?? "");
            dialog.current?.showModal();
          }}
        >
          <span><strong>{name}</strong><Pencil aria-hidden="true" /></span>
        </button>
        {showSignature && (
          <button className="who identitySignature" title="个性签名" onClick={signatures}>
            <small>{signature || "暂无个性签名"}</small>
          </button>
        )}
      </div>
      <dialog className="nicknameDialog" ref={dialog} aria-labelledby="nicknameTitle">
        <form onSubmit={(event) => {
          event.preventDefault();
          partner.nickname = draft.trim();
          save();
          dialog.current?.close();
        }}>
          <h3 id="nicknameTitle">设置对方昵称</h3>
          {partner.name && <p>{partner.name}</p>}
          <input
            aria-label="对方昵称"
            placeholder={partner.name}
            maxLength={24}
            value={draft}
            onChange={(event) => edit(event.target.value)}
          />
          <small>仅在本机聊天顶部显示，留空恢复原名。</small>
          <div className="row">
            <button data-swipe-back type="button" onClick={() => dialog.current?.close()}>取消</button>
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
            <textarea
              rows={2}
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
        </>
      )}
      <button
        className="primary"
        disabled={!q.name.trim()}
        onClick={() => {
          if (owner !== undefined) updateCard(owner, info);
          const role = me ? "user" : "ai";
          setProfile(db, role, {
            ...getProfile(db, role),
            name: q.name,
            bio: me ? persona : q.bio,
          });
          if (!me) p.last = Date.now();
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
function CoupleSpace({ p, view }: { p: Person; view: (image: string) => void }) {
  const now = new Date(),
    today = new Date(Date.now() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  return (
    <div className="form spacePage sharedSpace">
      <CoupleBackdrop key={db.coupleCover} src={db.coupleCover}>
        <SpaceCoverPicker couple />
        <div className="pair">
          <Avatar owner={-1} plain size={74} />
          <Avatar owner={0} plain size={74} />
        </div>
        <Anniversary
          value={p.anniversary}
          today={today}
          onChange={(date) => {
            p.anniversary = date;
            save();
          }}
        />
      </CoupleBackdrop>
      <CoupleFeed view={view} />
    </div>
  );
}

function Memories({
  p,
  shared,
  add,
}: {
  p: Person;
  shared: boolean;
  add: (s: string, b: boolean) => void;
}) {
  const [s, type] = state("");
  const notes = p.notes
    .filter((n) => n.shared === shared && active(n))
    .reverse();
  return (
    <div className="form">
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
      <p>点击聊天气泡可手动收藏。可在「人格与记忆」查看原文、修订与归档。</p>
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
function profileCover(owner: number) {
  const cover = cardFor(owner).cover;
  // Older profiles may still reference a bundled image instead of an upload.
  return cover?.startsWith("@") ? "" : cover;
}

function SpaceCoverPicker({ couple = false }: { couple?: boolean }) {
  const field = couple ? "coupleCover" : "spaceCover";
  const picker = useRef<HTMLInputElement>(null);
  const last = useRef(-Infinity);
  const [busy, setBusy] = state(false);
  return (
    <>
      <button
        type="button"
        className="spaceCoverPicker"
        aria-label={couple ? "更换情侣空间背景" : "更换我的空间背景"}
        title="双击更换空间背景"
        disabled={busy}
        onClick={(e) => {
          const now = performance.now();
          if (e.detail === 0 || e.detail === 2 || now - last.current <= 400) {
            last.current = -Infinity;
            picker.current?.click();
          } else last.current = now;
        }}
      />
      <input
        ref={picker}
        hidden
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (!file) return;
          setBusy(true);
          try {
            const image = await photo(file, 1800);
            const previous = db[field];
            db[field] = image;
            if (!(await save())) {
              db[field] = previous;
              alert("空间背景未保存，请检查本机存储空间");
            }
          } catch {
            alert("无法读取图片，请换一张试试");
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}

function SpacePhotos({ posts, view }: {
  posts: { img?: string; t: number }[];
  view: (image: string) => void;
}) {
  const photos = posts.filter(post => post.img);
  if (!photos.length) return <p>还没有照片</p>;
  return (
    <div className="spacePhotos">
      {photos.map((post, index) => (
        <button key={post.t} onClick={() => view(post.img!)}>
          <img src={post.img} alt={`照片 ${index + 1}`} />
        </button>
      ))}
    </div>
  );
}

function Feed({ view, owner }: { view: (s: string) => void; owner?: number }) {
  const author = owner ?? -1,
    person = ownerOf(author),
    role = author >= 0;
  const [tab, setTab] = state("动态");
  const editor = useRef<HTMLTextAreaElement>(null);
  const posts = db.posts.filter((m) => owner === undefined || m.id === owner);
  const [s, type] = state(""),
    [pic, image] = state(""),
    [writing, setWriting] = state(false),
    [problem, setProblem] = state(""),
    [index, comment] = state(-1),
    [text, write] = state("");
  return (
    <div className="form spacePage personalSpace">
      <div className="cover feedCover">
        <Art src={(!role && db.spaceCover) || profileCover(author)} />
        {!role && <SpaceCoverPicker />}
      </div>
      <div className="spaceIdentity">
        <Avatar owner={author} size={66} plain={owner !== undefined} />
        <button className="writeStatus" onClick={() => {
          setTab("动态");
          requestAnimationFrame(() => editor.current?.focus());
        }}><Plus size={16}/>写说说</button>
        <div>
          <strong>{person.name || (role ? "角色" : "我")}</strong>
          {cardFor(author).signature && <small>{cardFor(author).signature}</small>}
        </div>
      </div>
      <div className="spaceTabs" role="group" aria-label="空间内容">
        {["动态", "媒体", "喜欢"].map(label => (
          <button key={label} aria-pressed={tab === label} onClick={() => {
            setTab(label);
            comment(-1);
          }}>{label}</button>
        ))}
      </div>
      {tab === "媒体" && <SpacePhotos posts={posts} view={view}/>}
      <div className="statusComposer" hidden={tab !== "动态"}>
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
        ref={editor}
        rows={1}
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
      </div>
      {tab === "动态" && !posts.length && <p>还没有说说</p>}
      {tab === "喜欢" && !posts.some(m => m.like) && <p>还没有喜欢的动态</p>}
      {tab !== "媒体" && posts.map((m, i) => {
        if (tab === "喜欢" && !m.like) return null;
        const a = db.people[m.id] || db.me;
        return (
          <div className="post timelineItem" key={m.t}>
            <div className="row">
              <Avatar owner={m.id} size={36} plain={owner !== undefined} />
              <strong>{a.name || (m.id < 0 ? "我" : "角色")}</strong>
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
                {db.me.name || "我"}：{x}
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
  music,
  p,
  submit,
  close,
}: {
  music: Pick<Listening, "heart" | "setHeart">;
  p: Person;
  submit: (s: string) => void;
  close: () => void;
}) {
  const link = useHeartPicker(music);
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
    call = p;
    callSession++;
    dialog.current?.focus({ preventScroll: true });
    const start = Date.now();
    const elapsed = () => Math.max(0, Math.floor((Date.now() - start) / 1000));
    const t = setInterval(() => tick(elapsed()), 1000);
    return () => {
      call = undefined;
      clearInterval(t);
      voiceRequest?.abort();
      p.calls.unshift({ t: start, seconds: elapsed(), fromMe: true });
      save();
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
    stopSpeaking();
    sentInCall.current = true;
    setCaption("");
    hint("");
    showHelp(false);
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
        <div className="callLayout" inert={!!link.picker} onClick={() => showHelp(false)}>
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
            <LinkedAvatars heart={link.heart} chooseHeart={link.open} size={80} />
            {p.name && <strong>{p.name}</strong>}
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
        {link.picker}
      </div>
    </div>
  );
}
init()
  .then(restoreKeys)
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
  if (!src) return null;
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
  signatures,
  inline,
  close,
  view,
  chat,
}: {
  owner: number;
  signatures: () => void;
  inline: boolean;
  close: () => void;
  view: (s: string) => void;
  chat: () => void;
}) {
  const [page, setPage] = state("个人资料");
  const me = owner === -1,
    person = ownerOf(owner),
    card = cardFor(owner),
    cover = profileCover(owner);
  const count = db.posts.filter((m) => m.id === owner).length;
  const list = useRef<HTMLDivElement>(null);
  const back = () => (page === "个人资料" ? close() : setPage("个人资料"));
  const swipeBack = useSwipeBack(back);
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [page]);
  function patch(changes: Partial<CardData>) {
    updateCard(owner, changes);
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
      ref={swipeBack}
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
                aria-label={cover ? "查看封面" : "添加封面"}
                onClick={() => cover ? view(cover) : setPage("更换封面")}
              >
                <Art src={cover} />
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
                  <h2>{person.name || (me ? "我" : "角色")}</h2>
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
                  <span>9999+</span>
                </button>
              </div>
              <button className="detailLine" title="个性签名" onClick={signatures}>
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
            </div>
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
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
