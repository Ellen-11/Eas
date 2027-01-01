import { AppSelect } from "./AppSelect";
import { useState } from "react";
import {
  AudioLines,
  BookHeart,
  Headphones,
  ListMusic,
  MessageCircle,
  MessagesSquare,
  Moon,
  NotebookPen,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { intervals, type Preferences } from "./companion";
import { db, save } from "./store";
import "./systemSettings.css";

const features = [
  [
    "lyrics",
    AudioLines,
    "歌词感知",
    "聊天时分享歌手、进度、当前歌词和前后各一句。",
  ],
  [
    "analysis",
    ListMusic,
    "完整歌词分析",
    "分析整首歌的主题和情绪，重听时复用本机结果。",
  ],
  [
    "active",
    MessageCircle,
    "主动听歌互动",
    "角色结合人设和聊天决定开口，或安静陪你听。",
  ],
  [
    "remember",
    BookHeart,
    "歌曲记忆",
    "记录初听日期、次数和聊天。关闭后保留旧记录。",
  ],
  [
    "annotate",
    NotebookPen,
    "允许角色留下批注",
    "角色可读取当前一句，在歌词下方留下短评。",
  ],
] as const;

export function CompanionSettings() {
  const prefs = db.companion;
  const [saving, setSaving] = useState(false);
  async function change(patch: Partial<Preferences>) {
    setSaving(true);
    db.companion = { ...prefs, ...patch };
    if (!(await save())) db.companion = prefs;
    setSaving(false);
  }
  function toggle(
    key: (typeof features)[number][0] | "quiet",
    Icon: LucideIcon,
    label: string,
    help: string,
  ) {
    return (
      <div key={key}>
        <button
          type="button"
          className="scorePreference"
          role="switch"
          aria-checked={prefs[key]}
          disabled={saving}
          onClick={() => void change({ [key]: !prefs[key] })}
        >
          <Icon size={19} />
          {label}
          <span aria-hidden="true" />
        </button>
        <small>{help}</small>
      </div>
    );
  }
  const all = features.every(([key]) => prefs[key]);
  const interval = intervals[prefs.frequency] || prefs.seconds;
  return (
    <div className="systemSettings companionSettings">
      <div className="companionIntro">
        <Headphones size={19} />
        <strong>一起听歌</strong>
        <button
          disabled={saving}
          onClick={() =>
            void change(
              Object.fromEntries(features.map(([key]) => [key, !all])),
            )
          }
        >
          {all ? "全部关闭" : "一键开启"}
        </button>
      </div>
      <small>
        {db.mind.gateway
          ? "旧版网关仅支持本地歌曲记忆。请切换到独立模型库使用 AI 陪听。"
          : "开启后，相关歌词和聊天会发给所选模型。分析、互动和批注会自动请求模型，可能产生费用。"}
      </small>
      {features.map(([k, Icon, label, help]) => toggle(k, Icon, label, help))}
      <h4>互动节奏</h4>
      <label className="idleInterval">
        <Timer size={19} />
        互动频率
        <AppSelect
          aria-label="互动频率"
          disabled={saving}
          value={prefs.frequency}
          onChange={(e) =>
            void change({
              frequency: e.target.value as Preferences["frequency"],
            })
          }
        >
          {Object.keys(intervals).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </AppSelect>
      </label>
      {prefs.frequency === "自定义" && (
        <label className="idleInterval">
          互动间隔
          <AppSelect
            aria-label="互动间隔"
            disabled={saving}
            value={prefs.seconds}
            onChange={(e) => void change({ seconds: Number(e.target.value) })}
          >
            {[15, 30, 45, 60, 90, 120, 180, 300].map((n) => (
              <option key={n} value={n}>
                {n} 秒
              </option>
            ))}
          </AppSelect>
        </label>
      )}
      <small>在前台播放时，每 {interval} 秒给角色一次互动机会。</small>
      <label className="idleInterval">
        <MessagesSquare size={19} />
        每首歌主动消息上限
        <AppSelect
          aria-label="每首歌主动消息上限"
          disabled={saving}
          value={prefs.limit}
          onChange={(e) => void change({ limit: Number(e.target.value) })}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} 条
            </option>
          ))}
        </AppSelect>
      </label>
      {toggle(
        "quiet",
        Moon,
        "夜间免打扰",
        "23:00 至次日 08:00 暂停主动消息和批注。",
      )}
    </div>
  );
}
