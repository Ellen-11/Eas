import { useState, type CSSProperties } from "react";
import {
  ChevronRight,
  Type,
  PanelLeft,
  MessageCircle,
  Music2,
  Palette,
  PanelsTopLeft,
  BookHeart,
  Send,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import { db } from "./store";
import { isMaterial, palettes } from "./bubbles";
import { ScoreExample } from "./NoteCard";
import { styles, type Look } from "./looks";
import { displayColor, labels, type ColorKey } from "./colorMath";
import { ColorWheel, Paint } from "./ColorWheel";

const groups: [string, LucideIcon, ColorKey[]][] = [
  ["字体", Type, ["ink", "ownText", "hisText"]],
  ["侧边栏", PanelLeft, ["sideBackground", "sideText", "sideIcon"]],
  ["AI 思考链", Music2, ["scoreBackground", "scoreText", "scoreStaff"]],
  ["聊天气泡", MessageCircle, ["mine", "other"]],
  ["聊天界面", PanelsTopLeft, ["header", "bar", "buttonColor"]],
  ["页面与主题", Palette, ["paper", "accent"]],
];

function ColorPreview({ look: l, field }: { look: Look; field: ColorKey }) {
  // Optional variables may be inherited from a saved look while testing Reset.
  const vars = {
    "--sideBackground": "initial",
    "--sideText": "initial",
    "--sideIcon": "initial",
    "--buttonColor": "initial",
    "--buttonInk": "initial",
    "--scoreBackground": "initial",
    "--scoreText": "initial",
    "--scoreStaff": "initial",
    "--scoreLineOpacity": "initial",
    ...styles(l),
  } as CSSProperties;
  const button = (
    <span className="paintSend">
      <Send size={16} />
    </span>
  );
  const line = (
    <span className="paintCompose">
      <span>发消息…</span>
      {button}
    </span>
  );
  const own = field === "ownText" || field === "mine";
  const sample = field.startsWith("score") ? (
    <ScoreExample />
  ) : field.startsWith("side") ? (
    <div className="paintSidebar">
      <strong>我们的空间</strong>
      <span>
        <BookHeart size={19} />
        共同回忆
        <ChevronRight size={16} />
      </span>
    </div>
  ) : field === "header" || field === "ink" || field === "accent" ? (
    <div className="paintHeader">
      <PanelLeft size={21} />
      <span>
        和你一起看海<small>在线</small>
      </span>
      <MoreHorizontal size={22} />
    </div>
  ) : field === "bar" || field === "buttonColor" ? (
    line
  ) : (
    <div className={"msg " + (own ? "mine" : "")}>
      <span className="bubble">{own ? "好呀，等我 ♡" : "一起去看海吗？"}</span>
    </div>
  );
  return (
    <div className="paintPreview" inert data-field={field} style={vars}>
      {sample}
    </div>
  );
}

type Patch = (delta: Partial<Look>) => void;
function MaterialOptions({ mine, patch }: { mine: boolean; patch: Patch }) {
  const l = db.look;
  const palette = mine ? "bonPalette" : "hisPalette",
    mix = mine ? "bonMix" : "hisMix";
  if (!isMaterial(mine ? l.bonRight : l.bonLeft)) return null;
  const side = mine ? "我的" : "角色";
  return (
    <div className="materialOptions">
      <label>
        {side}材质色卡
        <select
          value={l[palette]}
          onChange={(e) => patch({ [palette]: e.target.value })}
        >
          {Object.entries(palettes).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {side}混色方式
        <select
          value={l[mix]}
          onChange={(e) => patch({ [mix]: e.target.value })}
        >
          <option value="milk">奶白配主色</option>
          <option value="duo">双色</option>
          <option value="wash">白色渐染</option>
        </select>
      </label>
    </div>
  );
}

export function ColorStudio({ patch }: { patch: Patch }) {
  const [field, choose] = useState<ColorKey>();
  const l = db.look;
  return (
    <div className="paintStudio">
      {groups.map(([name, Icon, keys]) => (
        <section className="paintGroup" key={name} aria-label={name}>
          <h4>
            <Icon size={17} />
            {name}
          </h4>
          <div className="paintGrid">
            {keys.map((key) => {
              const color = displayColor(l, key);
              return (
                <button
                  type="button"
                  key={key}
                  aria-label={labels[key]}
                  aria-haspopup="dialog"
                  data-color={key}
                  onClick={() => choose(key)}
                >
                  <Paint color={color} />
                  <span>{labels[key]}</span>
                </button>
              );
            })}
          </div>
          {name === "聊天气泡" && (
            <>
              {(l.bonRight || l.bonLeft || l.mineImg || l.otherImg) && (
                <p>底色用于原气泡，图片和装饰款保留原图案。</p>
              )}
              <MaterialOptions mine patch={patch} />
              <MaterialOptions mine={false} patch={patch} />
            </>
          )}
        </section>
      ))}
      {field && (
        <ColorWheel
          field={field}
          look={l}
          apply={patch}
          close={() => choose(undefined)}
          preview={(draft) => <ColorPreview field={field} look={draft} />}
        />
      )}
    </div>
  );
}
