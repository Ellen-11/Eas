import { AppSelect } from "./AppSelect";
import { createElement, useState, type ReactNode } from "react";
import { db } from "./store";
import { base, type Look } from "./looks";
import "./bonbon/bonbon.js";
import "./bonbon/animals.js";
import "./bonbon/jelly.css";
import "./bonbon/prints.css";
import "./bubbles.css";

const groups = {
  成品: {
    dew: "拟态水珠",
    mist: "水雾玻璃",
    bunny: "兔兔糖纸",
    bear: "冬眠熊",
    roof: "奶芙甜屋",
    apple: "青苹果乐园",
    cat: "小猫发呆",
    snow: "初雪被窝",
    frost: "星雪微光",
    doze: "趴趴白猫",
  },
  软糖: {
    "cat-milk": "奶白猫耳",
    "cat-peach": "柔桃猫耳",
    "cat-salt": "海盐猫耳",
    "rabbit-milk": "奶白兔耳",
    "rabbit-peach": "柔桃兔耳",
    "rabbit-salt": "海盐兔耳",
    "bear-milk": "奶白熊耳",
    "bear-peach": "柔桃熊耳",
    "bear-salt": "海盐熊耳",
  },
  动态: {
    "snow-walk": "绒帽小猫",
    "grey-pout": "才没有生气",
    "black-light": "扑光点",
    "black-stars": "踩星星",
    "black-sleep": "打瞌睡",
    "polar-nap": "白熊小憩",
    "polar-peek": "白熊偷看",
    "polar-yawn": "白熊哈欠",
    "polar-hug-snow": "抱白猫",
    "polar-hug-grey": "抱灰猫",
    "polar-hug-black": "抱黑猫",
  },
  印花: {
    whisk: "奶油耳朵",
    maple: "枫糖书店",
    moon: "晾月亮",
    radio: "点心电台",
    sea: "海风杂货铺",
    lemon: "柠檬镇",
    duck: "小鸭下课啦",
    bobo: "啵啵海",
    post: "瓜子邮局",
    postSmall: "瓜子小信",
    postPlain: "素色信纸",
    wool: "再近一点",
    wool2: "再近一点 Ⅱ",
    panda: "饭团点名",
    panda2: "饭团点名 Ⅱ",
  },
  材质: {
    pencil: "奶色铅笔",
    cream: "奶霜",
    bun: "馒头",
    glaze: "亮釉",
    jelly: "果冻",
  },
};
type Group = keyof typeof groups;
const categories = Object.keys(groups) as Group[];
const findGroup = (id: string) =>
  categories.find((g) => Object.hasOwn(groups[g], id));
const palettes = {
  snow: "苍山负雪",
  cabin: "雪野小屋",
  cocoa: "蓝可可",
  mint: "薄荷圣代",
  caramel: "焦糖羊羔",
  berry: "草莓格子",
  sea: "海盐漂流瓶",
  ink: "砚蓝与胭雾",
};
const faces = {
  curious: "好奇",
  happy: "开心",
  shy: "害羞",
  kiss: "亲亲",
  sleepy: "困困",
  wink: "眨眼",
  pout: "气鼓鼓",
  wow: "吃惊",
  smile: "微笑",
};
const myKeys = {
  id: "bonRight",
  face: "bonFace",
  trim: "bonTrim",
  palette: "bonPalette",
  mix: "bonMix",
  quiet: "bonQuiet",
  motion: "bonMotion",
} as const;
const hisKeys = {
  id: "bonLeft",
  face: "hisFace",
  trim: "hisTrim",
  palette: "hisPalette",
  mix: "hisMix",
  quiet: "hisQuiet",
  motion: "hisMotion",
} as const;
function skin(id: string, mine: boolean, text: string) {
  const l = db.look;
  const keys = mine ? myKeys : hisKeys;
  const side = mine ? "right" : "left";
  switch (findGroup(id)) {
    case "软糖": {
      const [ear, tint] = id.split("-");
      return (
        <span
          className="jelly"
          data-ear={ear}
          data-tint={tint}
          data-side={side}
          data-trim={l[keys.trim]}
          data-face={l[keys.face]}
        >
          {text}
        </span>
      );
    }
    case "动态": {
      const [kind, action, guest] = id.split("-");
      return createElement(
        "tide-animal",
        {
          key: id + side + l[keys.motion],
          kind,
          guest,
          action,
          side: mine ? "out" : "in",
          paused: l[keys.motion] ? undefined : "",
        },
        text,
      );
    }
    case "印花":
      return (
        <span className="print" data-art={id + Number(mine)}>
          {text}
        </span>
      );
    case "材质":
      return createElement(
        "bonbon-bubble",
        {
          material: id,
          side,
          palette: Object.hasOwn(palettes, l[keys.palette])
            ? l[keys.palette]
            : "berry",
          mix: l[keys.mix],
        },
        text,
      );
    case "成品":
      if (id === "dew" || id === "mist")
        return <span className={`glassBubble ${id}`}>{text}</span>;
      if (id === "frost" || id === "doze")
        return (
          <span
            className={`milkBubble ${id}`}
            data-side={side}
            data-quiet={l[keys.quiet]}
          >
            {text}
            <span className="milkArt" aria-hidden="true" />
          </span>
        );
      return createElement(
        "bonbon-bubble",
        { theme: id, side, quiet: l[keys.quiet] ? "" : undefined },
        text,
      );
    default:
      return text;
  }
}
export function Bubble({
  mine,
  text,
  onClick,
}: {
  mine: boolean;
  text: string;
  onClick?: () => void;
}) {
  const id = mine ? db.look.bonRight : db.look.bonLeft;
  const group = findGroup(id);
  const artwork = mine ? db.look.mineImg : db.look.otherImg;
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      className={group ? "bonWrap" : "bubble"}
      data-group={group}
      data-skin={group ? id : undefined}
      data-artwork={artwork ? true : undefined}
      data-plain={
        (!group && !artwork &&
          (mine ? db.look.mine === base.mine : db.look.other === base.other)) ||
        undefined
      }
      onClick={onClick}
      style={onClick ? undefined : { fontFamily: db.font, fontSize: db.size }}
    >
      {skin(id, mine, text)}
    </Tag>
  );
}
export function BubbleGallery({
  mine,
  patch,
  children,
}: {
  mine: boolean;
  patch: (p: Partial<Look>) => void;
  children: ReactNode;
}) {
  const l = db.look;
  const keys = mine ? myKeys : hisKeys;
  const other = mine ? hisKeys : myKeys;
  const id = l[keys.id];
  const active = findGroup(id);
  const [group, setGroup] = useState<Group | "自定义">(active || "成品");
  const choose = (value: string) => patch({ [keys.id]: value });
  // Applying a pair copies only the settings relevant to that design.
  const pairOptions: Record<Group, (keyof typeof myKeys)[]> = {
    成品: id === "dew" || id === "mist" ? [] : ["quiet"],
    软糖: ["face", "trim"],
    动态: ["motion"],
    印花: [],
    材质: ["palette", "mix"],
  };
  const pairedKeys: (keyof typeof myKeys)[] = active
    ? ["id", ...pairOptions[active]]
    : [];
  function pair() {
    patch(Object.fromEntries(pairedKeys.map((k) => [other[k], l[keys[k]]])));
  }
  function option(
    key: "face" | "trim" | "palette" | "mix",
    title: string,
    items: Record<string, string>,
  ) {
    return (
      <label>
        {title}
        <AppSelect
          value={l[keys[key]]}
          onChange={(e) => patch({ [keys[key]]: e.target.value })}
        >
          {Object.entries(items).map(([id, name]) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </AppSelect>
      </label>
    );
  }
  return (
    <div className="bonGallery">
      <div className="row">
        <strong>
          {active ? (groups[active] as Record<string, string>)[id] : "原气泡"}
        </strong>
        <span className="spacer" />
        {active && (
          <>
            <button
              className="bonReset"
              onClick={pair}
              disabled={pairedKeys.every((k) => l[keys[k]] === l[other[k]])}
            >
              成对使用
            </button>
            <button className="bonReset" onClick={() => choose("")}>
              切回原气泡
            </button>
          </>
        )}
      </div>
      <div className="bonTabs">
        {[...categories, "自定义" as const].map((g) => (
          <button
            key={g}
            aria-pressed={g === group}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>
      {group === "成品" && (
        <label className="bonToggle">
          <input
            type="checkbox"
            checked={l[keys.quiet]}
            onChange={(e) => patch({ [keys.quiet]: e.target.checked })}
          />
          精简装饰
        </label>
      )}
      {group === "动态" && (
        <label className="bonToggle">
          <input
            type="checkbox"
            checked={l[keys.motion]}
            onChange={(e) => patch({ [keys.motion]: e.target.checked })}
          />
          播放动画
        </label>
      )}
      {group === "软糖" && (
        <div className="bonOptions">
          {option("face", "表情", faces)}
          {option("trim", "装饰", {
            all: "表情和爪爪",
            face: "只留表情",
            plain: "只留耳朵",
          })}
        </div>
      )}
      {group === "材质" && (
        <div className="bonOptions">
          {option("palette", "色卡", palettes)}
          {option("mix", "配色", {
            milk: "奶白配主色",
            duo: "双色",
            wash: "白色渐染",
          })}
        </div>
      )}
      {group === "自定义" ? (
        <>
          {active && (
            <small>
              切回原气泡后，以下设置将应用到{mine ? "我的气泡" : "他的气泡"}。
            </small>
          )}
          {children}
        </>
      ) : (
        <>
          <div className="bonGrid">
            {Object.entries(groups[group]).map(([item, name]) => (
              <button
                key={item}
                className="bonItem"
                aria-label={name}
                data-id={item}
                aria-pressed={id === item}
                onClick={() => choose(item)}
              >
                {skin(item, mine, name)}
              </button>
            ))}
          </div>
          <small>
            部分气泡来自{" "}
            <a
              href="https://github.com/wynsyl1014/chat-bonbon"
              target="_blank"
              rel="noopener noreferrer"
            >
              wynsyl1014 / Chat Bonbon
            </a>
            ，仅供免费自用、学习和修改，禁止商用或转卖。
          </small>
        </>
      )}
    </div>
  );
}
