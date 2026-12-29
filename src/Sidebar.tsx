import { useEffect, useRef, useState } from "react";
import { useBackStep } from "./androidBack";
import {
  BookHeart,
  BookOpen,
  Headphones,
  Heart,
  Menu,
  MessageCircleMore,
  NotebookPen,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  ScanLine,
  Search,
  Settings,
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

const groups = [
  [
    "",
    [
      ["当前聊天", MessageCircleMore],
      ["聊天记录", Search],
    ],
  ],
  [
    "我们的空间",
    [sharedLinks[1], sharedLinks[2], sharedLinks[3], sharedLinks[0]],
  ],
  [
    "角色与记忆",
    [
      ["他的视角", ScanLine],
      ["角色人设", UserRound],
      ["人格与记忆", BookHeart],
      ["长期记忆", Pin],
      ["世界书", BookOpen],
      ["日记本", NotebookPen],
    ],
  ],
] as const;

const tools = [
  ["我的人设", Pencil],
  ["美化中心", Palette],
  ["设置", Settings],
] as const;

const wideScreen = window.matchMedia("(min-width: 960px)");
const preference = "ese:sidebar";

export function useSidebar() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [wide, setWide] = useState(wideScreen.matches);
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
      setDrawer(false);
      setWide(wideScreen.matches);
    }
    wideScreen.addEventListener("change", resize);
    return () => wideScreen.removeEventListener("change", resize);
  }, []);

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
    wide,
    drawer,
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
        onClick={() => show(true)}
      >
        {wide ? <PanelLeftOpen /> : <Menu />}
      </button>
    ),
  };
}

type SidebarProps = {
  drawer: boolean;
  inactive: boolean;
  current: string;
  close: () => void;
  navigate: (target: string) => void;
  profile: (owner: number) => void;
};

export function Sidebar({
  drawer,
  inactive,
  current,
  close,
  navigate,
  profile,
}: SidebarProps) {
  const [draft, setDraft] = useState<typeof db.sidePaper>();
  useBackStep(!!draft && drawer, () => setDraft(undefined), "drawer");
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
  const dismiss = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (drawer) dismiss.current?.focus({ preventScroll: true });
  }, [drawer]);

  const partner = db.people[0];
  const days = 1 + (Date.parse(ymd()) - Date.parse(partner.anniversary)) / day;
  const label = drawer ? "关闭侧边栏" : "收起侧边栏";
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
          if (event.key === "Escape") draft ? setDraft(undefined) : close();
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
        <div className="sideBanner">
          <button
            className="sideDismiss"
            ref={dismiss}
            onClick={close}
            aria-label={label}
            title={label}
          >
            {drawer ? <X size={20} /> : <PanelLeftClose size={19} />}
          </button>
          <div className="sidePair" inert={!!draft}>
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
        <div className="sideList" inert={!!draft}>
          {groups.map(([heading, links]) => (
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
                  onClick={() => navigate(name)}
                >
                  <span className="sideIcon">
                    <Icon size={19} />
                  </span>
                  {name}
                  {heading === "角色与记忆" && (
                    <ChevronRight className="sideNext" size={16} />
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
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
        ) : (
          <div className="sideFoot">
            <button onClick={editPaper}>
              <ImagePlus size={19} />
              换背景
            </button>
            {tools.map(([name, Icon]) => (
              <button
                key={name}
                onClick={() => navigate(name)}
                aria-current={current === name ? "page" : undefined}
                title={name === "设置" ? "API 与模型设置" : name}
              >
                <Icon size={18} />
                {name}
              </button>
            ))}
          </div>
        )}
      </aside>
    </>
  );
}
