import { AppSelect } from "./AppSelect";
import { useState, type ReactNode } from "react";
import { Clock, Heart, MessageCircle, Moon } from "lucide-react";
import { cancelCoupleActivity } from "./coupleActivity";
import { db, save, type Person } from "./store";
import "./systemSettings.css";

export function SystemSettings({ person }: { person: Person }) {
  const [saving, setSaving] = useState(false);

  async function persist(undo: () => void) {
    setSaving(true);
    if (!(await save())) undo();
    setSaving(false);
  }

  function toggle(
    label: string,
    icon: ReactNode,
    checked: boolean,
    change: (next: boolean) => void,
  ) {
    return (
      <button
        type="button"
        className="scorePreference"
        role="switch"
        aria-checked={checked}
        disabled={saving}
        onClick={() => {
          change(!checked);
          void persist(() => change(checked));
        }}
      >
        {icon}
        {label}
        <span aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="systemSettings">
      {toggle(
        "本机时间感知",
        <Clock size={19} />,
        db.shareLocalTime,
        (next) => {
          db.shareLocalTime = next;
        },
      )}
      <h4>AI 自主互动</h4>
      {db.mind.gateway ? (
        <small>旧版网关不支持情侣空间互动。</small>
      ) : (
        <>
          {toggle("情侣空间互动", <Heart size={19} />, db.coupleAI, (next) => {
            db.coupleAI = next;
            if (!next) cancelCoupleActivity();
          })}
          {db.coupleAI && (
            <small>
              {db.pool.enabled
                ? "对方可发动态、评论和回复。模型会读取近期动态、聊天和相关记忆，可能产生费用。照片不会上传。"
                : "连接模型后，对方可发动态、评论和回复。"}
            </small>
          )}
        </>
      )}
      <label className="idleInterval">
        <MessageCircle size={19} />
        空闲后主动发消息
        <AppSelect
          aria-label="空闲后主动发消息"
          disabled={saving}
          value={person.auto}
          onChange={(event) => {
            const { auto, last } = person;
            person.auto = Number(event.target.value);
            person.last = Date.now();
            void persist(() => Object.assign(person, { auto, last }));
          }}
        >
          {[0, 1, 10, 30, 60, 180, 360, 720, 1440].map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes ? minutes + " 分钟" : "关闭"}
            </option>
          ))}
        </AppSelect>
      </label>
      {person.auto > 0 && (
        <small>仅在应用处于前台时生效。定期请求模型可能产生费用。</small>
      )}
      {toggle(
        "23 点至次日 8 点免打扰",
        <Moon size={19} />,
        db.mind.quiet,
        (next) => {
          db.mind.quiet = next;
        },
      )}
    </div>
  );
}
