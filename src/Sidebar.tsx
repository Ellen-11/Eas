import { useSwipeBack } from "./useSwipeBack";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BookHeart,
  BookOpen,
  Heart,
  Headphones,
  Menu,
  Ellipsis,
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
  ChevronRight,
  RefreshCw,
  ListFilter,
} from "lucide-react";
import { Face } from "./avatar";
import { db } from "./store";
import { day, ymd } from "./mind";
import "./sidebar.css";

export const sharedLinks = [
  ["情侣空间", Heart],
  ["QQ 空间", Star],
  ["共同回忆", BookHeart],
] as const;

const homeGroups = [["我们的空间", sharedLinks]] as const;

const settingGroups = [
  [
    "角色与记忆",
    [
      ["角色中心", UserRound],
      ["角色人设", UserRound],
      ["人格与记忆", BookHeart],
      ["长期记忆", Pin],
      ["世界书", BookOpen],
      ["日记本", NotebookPen],
    ],
  ],
  [
    "应用设置",
    [
      ["系统设置", Settings],
      ["AI 陪听设置", Headphones],
      ["API 与模型设置", SlidersHorizontal],
      ["美化中心", Palette],
      ["请求日志", ListFilter],
      ["应用更新", RefreshCw],
      ["我的人设", Pencil],
      ["更多", Ellipsis],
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
  const paper = db.sidePaper;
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
  function back() {
    if (settings) setSettings(false);
    else close();
  }
  const swipe = useSwipeBack(back);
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
        <div ref={swipe} className="sideBackdrop" onClick={close} aria-hidden="true" />
      )}
      <aside
        ref={swipe}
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
          back();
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
                      <strong>{person.name || (index ? "我" : "角色")}</strong>
                    </button>
                  ))}
                  {partner.anniversary && <Heart className="sideHeart" size={16} fill="currentColor" />}
                </div>
              </div>
            </>
          )}
          {(settings ? settingGroups : homeGroups).map(([heading, links]) => (
            <div
              className={
                "sideGroup " +
                (heading === "我们的空间" ? "sideShared" : "sideRoles")
              }
              key={heading}
              aria-label={settings ? undefined : heading}
              role={settings ? undefined : "group"}
            >
              {settings ? (
                <h4>{heading}</h4>
              ) : (
                <div className="sharedDate">
                  {days > 0 && <small>在一起第 {days} 天</small>}
                </div>
              )}
              {links.map(([name, Icon]) => (
                <button
                  className="sideRow"
                  key={name}
                  aria-label={name}
                  aria-current={name === current ? "page" : undefined}
                  onClick={() => navigate(name)}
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
            <section aria-label="记忆存放">
              <div className="archiveHeading">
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
      </aside>
    </>
  );
}
