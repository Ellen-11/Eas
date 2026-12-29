import { Avatar } from "./avatar";
import { useBackTabs } from "./androidBack";
import { Bubble, BubbleGallery } from "./bubbles";
import { useState } from "react";
import {
  Upload,
  Download,
  Trash2,
  Check,
  RotateCcw,
  Plus,
  Bookmark,
  Droplets,
} from "lucide-react";
import { db, save, photo } from "./store";
import {
  frames,
  themes,
  paperClass,
  base,
  type Look,
  type Slot,
  parseLook,
  customStyles,
} from "./looks";
import { FontPicker } from "./fonts";
import { ScoreAppearance } from "./NoteCard";

const slots: Record<Slot, string> = {
  wall: "聊天壁纸",
  frame: "头像框",
  sticker: "我的气泡挂件",
  hisSticker: "他的气泡挂件",
  otherImg: "他的气泡底图",
  mineImg: "我的气泡底图",
  headImg: "顶部背景",
  sendImg: "发送图标",
};
const sections = [
  "主题",
  "气泡",
  "排版",
  "头像",
  "界面",
  "字体",
  "素材",
  "衣柜",
  "CSS",
];
function download(data: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "application/octet-stream" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function Studio() {
  const l = db.look;
  const [tab, change] = useBackTabs<string>("主题"),
    [slot, choose] = useState<Slot>("wall"),
    [name, setName] = useState(""),
    [msg, notify] = useState("");
  const [mine, setMine] = useState(true);
  const [original] = useState(() => ({ ...l }));
  const [initialGlass] = useState(db.liquidGlass);
  function patch(delta: Partial<Look>) {
    db.look = { ...db.look, ...delta };
    save();
  }
  function apply(x: Look) {
    db.look = { ...x };
    save();
    notify("已应用「" + x.name + "」");
  }
  function range(
    label: string,
    key: keyof Look,
    min: number,
    max: number,
    step = 1,
    unit = "",
  ) {
    const n = Number(l[key]);
    return (
      <label className="slider">
        {label}
        <output>
          {n}
          {unit}
        </output>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={unit ? n + unit : undefined}
          value={n}
          min={min}
          max={max}
          step={step}
          onChange={(e) => patch({ [key]: +e.target.value })}
        />
      </label>
    );
  }
  function flip(label: string, key: keyof Look) {
    return (
      <label className="flip">
        {label}
        <input
          type="checkbox"
          checked={Boolean(l[key])}
          onChange={(e) => patch({ [key]: e.target.checked })}
        />
      </label>
    );
  }
  function color(t: string, k: keyof Look) {
    return (
      <label className="pick">
        {t}
        <input
          type="color"
          value={String(l[k])}
          onChange={(e) => patch({ [k]: e.target.value })}
        />
      </label>
    );
  }
  function asset(k: Slot) {
    return (
      <div className="row">
        <button
          className="soft"
          onClick={() => {
            choose(k);
            change("素材");
            notify("");
          }}
        >
          {slots[k]} · 选图
        </button>
        {l[k] && <button onClick={() => patch({ [k]: "" })}>清除</button>}
      </div>
    );
  }
  const upload = (
    t: string,
    accept: string,
    fn: (f: File) => Promise<void>,
  ) => (
    <label className="upload soft">
      <Upload size={16} />
      {t}
      <input
        hidden
        type="file"
        accept={accept}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f)
            try {
              await fn(f);
            } catch {
              notify("导入失败，请检查文件格式和内容。");
            }
        }}
      />
    </label>
  );
  return (
    <div className="studio">
      <div className="sample">
        <div className={paperClass(l.wall)} />
        {[false, true].map((mine) => (
          <div key={+mine} className={"msg " + (mine ? "mine" : "")}>
            <Avatar owner={mine ? -1 : 0} />
            <Bubble
              mine={mine}
              text={mine ? "好呀，等我 ♡" : "一起去看海吗？"}
            />
          </div>
        ))}
      </div>
      <div className="studioTabs">
        {sections.map((x) => (
          <button
            key={x}
            aria-pressed={x === tab}
            onClick={() => {
              change(x);
              notify("");
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <section className="studioBody" key={tab}>
        {msg && <small role="status">{msg}</small>}
        {tab === "主题" && (
          <>
            <button
              type="button"
              className="glassSwitch"
              role="switch"
              aria-label="液态玻璃"
              aria-checked={db.liquidGlass}
              onClick={() => {
                db.liquidGlass = !db.liquidGlass;
                save();
              }}
            >
              <Droplets size={23} />
              <span>
                <strong>液态玻璃</strong>
                <small>全局折射、流光与轻触回弹</small>
              </span>
              <span className="glassTrack" />
            </button>
            <div className="row">
              <strong>整套主题</strong>
              <span className="spacer" />
              <button
                onClick={() => {
                  db.liquidGlass = initialGlass;
                  apply(original);
                }}
              >
                <RotateCcw size={15} />
                撤销本次外观更改
              </button>
            </div>
            <div className="swatches">
              {themes.map((t) => (
                <button
                  key={t.name}
                  onClick={() => apply({
                    ...t,
                    scoreBackground: l.scoreBackground,
                    scoreText: l.scoreText,
                  })}
                  aria-pressed={t.name === l.name}
                >
                  <div
                    style={{ backgroundColor: t.paper, color: t.accent }}
                    className={"mini " + t.wall}
                  >
                    <span style={{ background: t.other }} />
                    <span style={{ background: t.mine }} />
                    {t.bows && <b />}
                  </div>
                  {t.name}
                  {t.name === l.name && <Check size={15} />}
                </button>
              ))}
            </div>
            <p>点击立即应用。可在「衣柜」保存当前搭配，字体和字号独立保留。</p>
          </>
        )}
        {tab === "气泡" && (
          <>
            <div
              className="bonSide"
              role="group"
              aria-label="选择要编辑的气泡"
              onClick={(e) =>
                e.currentTarget.closest("section")?.scrollTo(0, 0)
              }
            >
              <button
                aria-label="我的气泡"
                aria-pressed={mine}
                onClick={() => setMine(true)}
              >
                我的气泡
              </button>
              <button
                aria-label="他的气泡"
                aria-pressed={!mine}
                onClick={() => setMine(false)}
              >
                他的气泡
              </button>
            </div>
            {range(
              "气泡不透明度",
              mine ? "transparent" : "hisTransparent",
              0,
              100,
              1,
              "%",
            )}
            <BubbleGallery
              key={mine ? "mine" : "his"}
              mine={mine}
              patch={patch}
            >
              <div className="pair">
                {color("气泡颜色", mine ? "mine" : "other")}
                {color("文字颜色", mine ? "ownText" : "hisText")}
              </div>
              {range("圆角", mine ? "radius" : "hisRadius", 0, 26)}
              {flip("细边框", mine ? "outline" : "hisOutline")}
              {asset(mine ? "mineImg" : "otherImg")}
              {asset(mine ? "sticker" : "hisSticker")}
            </BubbleGallery>
          </>
        )}
        {tab === "排版" && (
          <>
            {flip("连续消息共用头像", "group")}
            {flip("显示时间分隔", "stamp")}
            {flip("头像垂直居中", "align")}
            {range("消息间距", "gap", 8, 36)}
            {range("两侧留白", "padding", 6, 32)}
            {range("行高", "line", 1.1, 2.4, 0.1)}
            {range("字间距", "letter", 0, 6, 0.5)}
          </>
        )}
        {tab === "头像" && (
          <>
            {range("头像大小", "avatar", 30, 56)}
            {range("头像圆角", "round", 0, 50)}
            {flip("珍珠边框", "framed")}
            <div className="row">
              {Object.entries(frames).map(([id, name]) => (
                <button
                  key={id}
                  className="soft"
                  aria-pressed={l.frame === id}
                  onClick={() => patch({ frame: l.frame === id ? "" : id })}
                >
                  {l.frame === id && <Check size={14} />} {name}
                </button>
              ))}
            </div>
            {asset("frame")}
            <p>
              头像框支持透明图片。双击上方预览里的头像可换图，双击聊天里的头像可查看个人资料。
            </p>
          </>
        )}
        {tab === "界面" && (
          <>
            {flip("蕾丝花边", "trim")}
            {flip("缎带蝴蝶结", "bows")}
            {flip("信笺小猫", "kitten")}
            {flip("手账底纹", "pattern")}
            {flip("悬浮输入栏", "float")}
            <div className="pair">
              {color("背景颜色", "paper")}
              {color("强调色", "accent")}
              {color("顶部栏", "header")}
              {color("输入栏", "bar")}
            </div>
            <ScoreAppearance />
            {asset("wall")}
            {range("背景模糊", "blur", 0, 16)}
            {range("柔光遮罩", "tint", 0, 90)}
            {asset("headImg")}
            {asset("sendImg")}
          </>
        )}
        {tab === "字体" && (
          <>
            <FontPicker />
            <label>
              字号 · {db.size}px
              <input
                type="range"
                min="13"
                max="25"
                value={db.size}
                onChange={(e) => {
                  db.size = +e.target.value;
                  save();
                }}
              />
            </label>
          </>
        )}
        {tab === "素材" && (
          <>
            <label>
              应用位置
              <select
                value={slot}
                onChange={(e) => choose(e.target.value as Slot)}
              >
                {Object.entries(slots).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <div className="row">
              {upload("上传并应用", "image/*", async (f) => {
                const src = await photo(f, 1400);
                if (!db.materials.includes(src)) db.materials.unshift(src);
                patch({ [slot]: src });
                notify("已应用到" + slots[slot]);
              })}
              <button
                className="soft"
                onClick={() => {
                  patch({ [slot]: base[slot] });
                  notify("已恢复默认");
                }}
              >
                恢复默认
              </button>
            </div>
            <div className="library">
              {db.materials.map((s, i) => (
                <div key={i}>
                  <button
                    aria-label={"使用素材 " + (i + 1)}
                    onClick={() => {
                      patch({ [slot]: s });
                      notify("已应用到" + slots[slot]);
                    }}
                  >
                    <img src={s} />
                  </button>
                  <button
                    title="从素材库移除"
                    onClick={() => {
                      db.materials.splice(i, 1);
                      save();
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
            <p>
              点击素材即可在当前位置使用。移除素材库图片会保留已应用的样式。
            </p>
          </>
        )}
        {tab === "衣柜" && (
          <>
            <div className="row">
              <input
                placeholder="给搭配起个名字"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button
                className="soft"
                disabled={!name.trim()}
                onClick={() => {
                  db.closet.unshift({ ...l, name: name.trim() });
                  save();
                  setName("");
                  notify("已存入衣柜");
                }}
              >
                <Bookmark size={16} />
                保存
              </button>
            </div>
            {db.closet.map((x, i) => (
              <div className="row" key={i}>
                <button className="grow" onClick={() => apply(x)}>
                  {x.name}
                </button>
                <button
                  title="删除搭配"
                  onClick={() => {
                    db.closet.splice(i, 1);
                    save();
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <div className="row">
              {upload("导入主题", ".json", async (f) => {
                const x = parseLook(JSON.parse(await f.text()));
                db.closet.unshift(x);
                apply(x);
              })}
              <button
                className="soft"
                onClick={() =>
                  download(JSON.stringify(l), "ESE-" + l.name + ".json")
                }
              >
                <Download size={16} />
                导出当前
              </button>
            </div>
            <p>
              主题文件含当前外观、CSS
              和正在使用的装饰图片，不含聊天、头像、密钥或字体文件。
            </p>
            <button className="soft" onClick={() => apply(base)}>
              还原默认海豚主题
            </button>
          </>
        )}
        {tab === "CSS" && (
          <>
            <label>
              聊天样式
              <textarea
                rows={6}
                placeholder=".mine .bubble { color: #286ba6; }"
                maxLength={5000}
                value={l.css}
                onChange={(e) => patch({ css: e.target.value })}
              />
            </label>
            <p>
              支持 .bubble、.mine .bubble、.msg .face、.top、.who
              strong、.entry、.send、.song、.photo、.log
              的文字、颜色、行高、圆角、边框及阴影。外部链接与其他规则会被忽略。
            </p>
            {l.css && !customStyles(l.css) && <small>未识别到可用规则</small>}
            <div className="wrap">
              {upload("导入 CSS", ".css", async (f) => {
                const s = await f.text();
                if (s.length > 5000 || !customStyles(s)) throw Error();
                patch({ css: s });
              })}
              <button
                className="soft"
                onClick={() => download(l.css, "ESE.css")}
              >
                导出 CSS
              </button>
              <button onClick={() => patch({ css: "" })}>清空</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
