import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BookHeart,
  BookOpen,
  Headphones,
  Heart,
  Menu,
  Phone,
  Ellipsis,
  MessageCircleMore,
  NotebookPen,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Settings,
  Search,
  ChevronLeft,
  SlidersHorizontal,
  Star,
  UserRound,
  X,
  ImagePlus,
  ChevronRight,
  Check,
  RotateCcw,
} from "lucide-react";
import { Face } from "./avatar";
import { db, photo, save } from "./store";
import { day, ymd } from "./mind";
import "./sidebar.css";

export const sharedLinks = [
  ["一起听歌", Headphones],
  ["情侣空间", Heart],
  ["QQ 空间", Star],
  ["共同回忆", BookHeart],
] as const;

const shortcuts = [
  ["角色中心", UserRound],
  ["语音通话", Phone],
  ["更多", Ellipsis],
] as const;

const homeGroups = [
  ["", [["当前聊天", MessageCircleMore]]],
  [
    "我们的空间",
    [sharedLinks[1], sharedLinks[2], sharedLinks[3], sharedLinks[0]],
  ],
] as const;

const settingGroups = [
  [
    "应用设置",
    [
      ["API 与模型设置", SlidersHorizontal],
      ["美化中心", Palette],
      ["我的人设", Pencil],
      ["换背景", ImagePlus],
    ],
  ],
  [
    "角色与记忆",
    [
      ["角色人设", UserRound],
      ["人格与记忆", BookHeart],
      ["长期记忆", Pin],
      ["世界书", BookOpen],
      ["日记本", NotebookPen],
    ],
  ],
] as const;

const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "short" });

function DayIndex({
  current,
  read,
}: {
  current: string;
  read: (key: string) => void;
}) {
  // Store only the first message of each local day for the index. The full
  // conversation stays in the chat store, including edits and deletions.
  const messages = db.people[0].messages;
  const days = new Map<string, (typeof messages)[number]>();
  for (const m of messages) {
    const key = ymd(m.t);
    if (!days.has(key)) days.set(key, m);
  }
  const dates = [...days.keys()].sort().reverse();
  const today = ymd();
  return (
    <>
      {!dates.length && <p>还没有聊天记录</p>}
      {dates.map((key, i) => {
        const month = key.slice(0, 7);
        const first = days.get(key)!;
        const label = key === today ? "今天" : weekday.format(first.t);
        return (
          <div key={key}>
            {dates[i - 1]?.slice(0, 7) !== month && (
              <h4 className="dayMonth">
                {key.slice(0, 4)} 年 {Number(key.slice(5, 7))} 月
              </h4>
            )}
            <button
              className="dayLink"
              aria-current={current === key ? "page" : undefined}
              aria-label={dayTitle(key)}
              onClick={() => read(key)}
            >
              <time dateTime={key}>{key.slice(-2)}</time>
              <span>
                <small>{label}</small>
                <span>{first.text}</span>
              </span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </>
  );
}

export function dayTitle(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

const wideScreen = window.matchMedia("(min-width: 960px)");
const preference = "ese:sidebar";

export function useSidebar() {
  const trigger = useRef<HTMLButtonElement>(null);
  const offsets = useRef({ archive: 0, settings: 0 });
  const [wide, setWide] = useState(wideScreen.matches);
  const [settings, setSettings] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [pinned, setPinned] = useState(() => {
    try {
      return localStorage.getItem(preference) !== "closed";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    function resize() {
      if (!drawer && wideScreen.matches) setSettings(false);
      setDrawer(false);
      setWide(wideScreen.matches);
    }
    wideScreen.addEventListener("change", resize);
    return () => wideScreen.removeEventListener("change", resize);
  }, [drawer]);

  function show(visible: boolean) {
    if (wide) {
      setPinned(visible);
      try {
        localStorage.setItem(preference, visible ? "open" : "closed");
      } catch {
        // Private browsing may only allow an in-memory preference.
      }
    } else setDrawer(visible);
    if (!visible)
      requestAnimationFrame(() =>
        trigger.current?.focus({ preventScroll: true }),
      );
  }

  const visible = wide ? pinned : drawer;
  return {
    visible,
    offsets: offsets.current,
    wide,
    drawer,
    settings,
    setSettings,
    show,
    setDrawer,
    button: (!wide || !visible) && (
      <button
        ref={trigger}
        type="button"
        aria-label="打开侧边栏"
        title="打开侧边栏"
        aria-haspopup={wide ? undefined : "dialog"}
        aria-expanded={visible}
        onClick={() => {
          offsets.current.settings = 0;
          offsets.current.archive = 0;
          setSettings(false);
          show(true);
        }}
      >
        {wide ? <PanelLeftOpen /> : <Menu />}
      </button>
    ),
  };
}

type SidebarProps = {
  offsets: { archive: number; settings: number };
  drawer: boolean;
  inactive: boolean;
  settings: boolean;
  setSettings: (value: boolean) => void;
  read: (key: string) => void;
  current: string;
  close: () => void;
  navigate: (target: string) => void;
  profile: (owner: number) => void;
};

export function Sidebar({
  offsets,
  drawer,
  inactive,
  settings,
  setSettings,
  read,
  current,
  close,
  navigate,
  profile,
}: SidebarProps) {
  const [draft, setDraft] = useState<typeof db.sidePaper>();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const paper = draft ?? db.sidePaper;
  const picker = useRef<HTMLInputElement>(null);
  function editPaper() {
    setError("");
    setDraft(db.sidePaper);
  }
  async function chooseImage(file: File) {
    setReading(true);
    setError("");
    try {
      const image = await photo(file, 1800);
      setDraft((current) => current && { ...current, image, position: 50 });
    } catch {
      setError("图片加载失败，请换一张重试");
    } finally {
      setReading(false);
    }
  }
  async function savePaper() {
    if (!draft) return;
    const before = db.sidePaper;
    db.sidePaper = draft;
    if (await save()) setDraft(undefined);
    else {
      db.sidePaper = before;
      setError("未保存，请检查本机存储空间");
    }
  }
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    list.current!.scrollTop = settings ? offsets.settings : offsets.archive;
  }, [settings, offsets]);
  const dismiss = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (drawer) dismiss.current?.focus({ preventScroll: true });
  }, [drawer]);

  const partner = db.people[0];
  const days = 1 + (Date.parse(ymd()) - Date.parse(partner.anniversary)) / day;
  const label = drawer ? "关闭侧边栏" : "收起侧边栏";
  const dismissButton = (
    <button
      className="sideDismiss"
      ref={dismiss}
      onClick={close}
      aria-label={label}
      title={label}
    >
      {drawer ? <X size={20} /> : <PanelLeftClose size={19} />}
    </button>
  );
  return (
    <>
      {drawer && (
        <div className="sideBackdrop" onClick={close} aria-hidden="true" />
      )}
      <aside
        className={
          "sideMenu " +
          (drawer ? "sideDrawer" : "sideDock") +
          (paper.image ? " hasSidePaper" : "")
        }
        role={drawer ? "dialog" : "navigation"}
        aria-label="侧边栏"
        aria-modal={drawer || undefined}
        inert={inactive}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (draft) setDraft(undefined);
          else if (settings) setSettings(false);
          else close();
        }}
      >
        {paper.image && (
          <img
            className="sidePhoto"
            alt=""
            src={paper.image}
            style={{
              opacity: paper.opacity / 100,
              // With cover, only the cropped axis moves.
              objectPosition: paper.position + "% " + paper.position + "%",
            }}
          />
        )}
        {settings && (
          <div className="sideHeading">
            <button
              aria-label="返回侧边栏首页"
              onClick={() => setSettings(false)}
              disabled={!!draft}
            >
              <ChevronLeft size={21} />
            </button>
            <h3>设置</h3>
            {dismissButton}
          </div>
        )}
        <div
          ref={list}
          key={settings ? "settings" : "archive"}
          onScroll={(e) => {
            offsets[settings ? "settings" : "archive"] =
              e.currentTarget.scrollTop;
          }}
          className={"sideList " + (settings ? "settingsList" : "dayIndex")}
          inert={!!draft}
        >
          {!settings && (
            <>
              <div className="sideBanner">
                {dismissButton}
                <div className="sidePair">
                  {[partner, db.me].map((person, index) => (
                    <button
                      key={index}
                      onClick={() => profile(index ? -1 : 0)}
                      aria-label={index ? "我的资料" : "角色资料"}
                      title={person.name}
                    >
                      <Face p={person} size={46} />
                      <strong>{person.name}</strong>
                    </button>
                  ))}
                  <Heart className="sideHeart" size={16} fill="currentColor" />
                </div>
              </div>

              <div className="sideShortcuts">
                {shortcuts.map(([name, Icon]) => (
                  <button
                    key={name}
                    title={name}
                    aria-label={name}
                    aria-current={name === current ? "page" : undefined}
                    onClick={() => navigate(name)}
                  >
                    <Icon size={20} />
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
          {(settings ? settingGroups : homeGroups).map(([heading, links]) => (
            <div
              className={
                "sideGroup " +
                (!heading
                  ? "sideChats"
                  : heading === "我们的空间"
                    ? "sideShared"
                    : "sideRoles")
              }
              key={heading}
            >
              {heading && (
                <h4>
                  {heading}
                  {heading === "我们的空间" && days > 0 && (
                    <small>在一起第 {days} 天</small>
                  )}
                </h4>
              )}
              {links.map(([name, Icon]) => (
                <button
                  className="sideRow"
                  key={name}
                  aria-label={name}
                  aria-current={name === current ? "page" : undefined}
                  onClick={() =>
                    name === "换背景" ? editPaper() : navigate(name)
                  }
                >
                  <span className="sideIcon">
                    <Icon size={19} />
                  </span>
                  {name}
                  {settings && <ChevronRight className="sideNext" size={16} />}
                </button>
              ))}
            </div>
          ))}

          {!settings && (
            <section aria-labelledby="dayHeading">
              <div className="archiveHeading">
                <h3 id="dayHeading">记忆存放</h3>
                <button
                  aria-label="搜索记忆"
                  onClick={() => navigate("搜索聊天记录")}
                >
                  <Search size={18} />
                </button>
              </div>
              <DayIndex current={current} read={read} />
            </section>
          )}
        </div>
        {!settings && (
          <div className="archiveFoot">
            <button onClick={() => setSettings(true)} title="设置">
              <Settings size={19} />
              设置
            </button>
          </div>
        )}
        {draft ? (
          <div className="sideEdit" role="group" aria-label="侧边栏背景">
            <div>
              <button onClick={() => setDraft(undefined)}>取消</button>
              <strong>侧边栏背景</strong>
              <button disabled={reading} onClick={savePaper}>
                <Check size={16} />
                保存
              </button>
            </div>
            {draft.image && (
              <>
                <label>
                  浓淡
                  <input
                    aria-label="背景浓淡"
                    type="range"
                    min="10"
                    max="100"
                    value={draft.opacity}
                    onChange={(e) =>
                      setDraft({ ...draft, opacity: +e.target.value })
                    }
                  />
                  <output>{draft.opacity}%</output>
                </label>
                <label>
                  位置
                  <input
                    aria-label="背景位置"
                    type="range"
                    min="0"
                    max="100"
                    value={draft.position}
                    onChange={(e) =>
                      setDraft({ ...draft, position: +e.target.value })
                    }
                  />
                  <output>{draft.position}%</output>
                </label>
              </>
            )}
            {error && <small role="alert">{error}</small>}
            <input
              ref={picker}
              type="file"
              accept="image/*"
              hidden
              aria-label="选择侧边栏图片"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (file) void chooseImage(file);
              }}
            />
            <div>
              <button
                disabled={reading || !draft.image}
                onClick={() => {
                  setDraft({ image: "", opacity: 80, position: 50 });
                  setError("");
                }}
              >
                <RotateCcw size={15} />
                恢复默认
              </button>
              <button
                className="primary"
                disabled={reading}
                onClick={() => picker.current?.click()}
              >
                <ImagePlus size={16} />
                {reading ? "读取中…" : "选择图片"}
              </button>
            </div>
          </div>
        ) : null}
      </aside>
    </>
  );
}
