import { useEffect, useState } from "react";
import { ChevronDown, Pipette, RotateCcw } from "lucide-react";
import { active } from "./mind";
import { db, save, type Message } from "./store";
import type { RoleNote, NoteMode } from "./roleNote";
import "./noteCard.css";

// Draw the clef and notes so WebViews don't need a music font or emoji fallback.
function Staff() {
  return (
    <span className="scoreStaff" aria-hidden="true">
      <svg viewBox="0 0 24 42" width="24">
        <path
          fill="currentColor"
          d="M13 1C5 6 13 20 14 33C15 41 7 40 9 38A2.6 2.6 0 1 0 5 36C5 42 17 44 15.4 33L11 10Q10 6 13 4C17 11 2 16 2 24C2 36 22 36 22 25C22 16 8 16 8 24Q8 28 12 29C7 24 15 19 18 24C24 34 4 36 4 25C4 18 22 10 13 1Z"
        />
      </svg>
      <svg className="scoreNote" viewBox="26 0 16 42" width="16">
        <ellipse
          cx="32"
          cy="27"
          rx="3.4"
          ry="2.3"
          transform="rotate(-22 32 27)"
        />
        <path d="M34 27V14H35.4C36 18 42 19 38 24C39 20 36 20 35.4 19V27Z" />
      </svg>
      <svg className="scoreNote" viewBox="42 0 20 42" width="20">
        <ellipse
          cx="47"
          cy="21"
          rx="3.4"
          ry="2.3"
          transform="rotate(-22 47 21)"
        />
        <ellipse
          cx="57"
          cy="19"
          rx="3.4"
          ry="2.3"
          transform="rotate(-22 57 19)"
        />
        <path d="M49 21V9L60.4 6.5V19H59V10L50.4 12V21Z" />
      </svg>
      <svg className="scoreNote" viewBox="65 0 16 42" width="16">
        <ellipse
          cx="71"
          cy="30"
          rx="3.4"
          ry="2.3"
          transform="rotate(-22 71 30)"
        />
        <path d="M73 30V17H74.4C75 21 81 22 77 27C78 23 75 23 74.4 22V30Z" />
      </svg>
      <svg className="scoreNote" viewBox="83 0 16 42" width="16">
        <ellipse
          cx="89"
          cy="24"
          rx="3.4"
          ry="2.3"
          transform="rotate(-22 89 24)"
        />
        <path d="M91 24V11H92.5V24Z" />
      </svg>
    </span>
  );
}

function title(ms?: number) {
  return ms === undefined
    ? "谱曲"
    : `谱曲 ${Math.max(1, Math.round(ms / 1000))} s`;
}

export function ScoreWaiting({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [since]);
  const seconds = Math.floor((performance.now() - since) / 1000);
  return (
    <div className="typing scorePending" role="status" aria-label="谱曲中">
      <div className="scorePaper scoreHead">
        <Staff />
        <span className="scoreTitle">谱曲中 {seconds} s</span>
      </div>
    </div>
  );
}

export function NoteCard({
  note,
  detail = false,
  example = false,
}: {
  note: RoleNote;
  detail?: boolean;
  example?: boolean;
}) {
  const fact =
    note.factId === undefined
      ? undefined
      : db.people[0].notes.find(
          (n) =>
            n.t === note.factId &&
            active(n) &&
            (n.source === undefined || !db.mind.hidden.includes(n.source)),
        );
  return (
    <details
      className="roleNote scorePaper"
      open={detail || example || db.noteMode === "expanded"}
    >
      <summary
        className="scoreHead"
        aria-label={`角色内心 · ${title(note.elapsedMs)}`}
        onClick={({ currentTarget }) => {
          const card = currentTarget.closest("details");
          const log = currentTarget.closest(".log");
          if (!card || card.open || !log) return;
          const atEnd = log.scrollHeight - log.clientHeight - log.scrollTop < 6;
          requestAnimationFrame(() => {
            if (!card.open) return;
            if (atEnd) {
              const room =
                card.getBoundingClientRect().top -
                log.getBoundingClientRect().top -
                10;
              log.scrollTop += Math.max(0, room);
            } else card.scrollIntoView({ block: "nearest" });
          });
        }}
      >
        <Staff />
        <span className="scoreTitle">{title(note.elapsedMs)}</span>
        <ChevronDown className="scoreChevron" size={14} />
      </summary>
      <div className="roleDescription">
        {note.aside.split(/(?<=[。！？!?；;])|\n+/).map(
          (line, i) =>
            line.trim() && (
              <p key={i} style={{ animationDelay: i * 70 + "ms" }}>
                {line.trim()}
              </p>
            ),
        )}
        {fact && <div className="scoreInfo">关联记忆　{fact.text}</div>}
        {detail && (
          <div className="scoreInfo">
            <div>心情　{note.mood}</div>
            <div>回复意图　{note.intent}</div>
          </div>
        )}
        {(note.demo || detail) && (
          <small>{note.demo ? "本机演示" : "AI 生成"}</small>
        )}
      </div>
    </details>
  );
}

export function MessageNote({ message }: { message: Message }) {
  const note =
    message.roleNote ??
    (message.noteOf !== undefined
      ? db.people[0].messages.find((m) => m.t === message.noteOf)?.roleNote
      : undefined);
  return note ? <NoteCard note={note} detail /> : null;
}

const palettes = {
  scoreBackground: [
    "#ffffff",
    "#ffe7ed",
    "#fff2d8",
    "#dff6ed",
    "#efe7ff",
    "#20334c",
  ],
  scoreText: ["#233d59", "#94465f", "#805129", "#20694f", "#644d95", "#ffffff"],
};

function ScoreColor({ field }: { field: keyof typeof palettes }) {
  const paper = field === "scoreBackground";
  const label = paper ? "背景颜色" : "字体颜色";
  const groupLabel = paper ? label : "字体与音符颜色";
  const value = db.look[field];
  const [draft, setDraft] = useState<string>();
  const selected = value.toLowerCase();
  function choose(color: string) {
    setDraft(undefined);
    if (selected === color) return;
    db.look = { ...db.look, [field]: color };
    void save();
  }
  return (
    <div className="scoreColor" role="group" aria-label={groupLabel}>
      <div className="scoreColorHead">
        <span>{groupLabel}</span>
        <input
          type="text"
          aria-label={label + "色号"}
          placeholder="默认"
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          value={draft ?? value.toUpperCase()}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const next = e.target.value.trim();
            if (/^#?[\da-f]{6}$/i.test(next))
              choose("#" + next.slice(-6).toLowerCase());
            else setDraft(next);
          }}
          onBlur={() => setDraft(undefined)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
          }}
        />
        <button
          type="button"
          disabled={!value}
          aria-label={"还原" + label}
          onClick={() => choose("")}
        >
          <RotateCcw size={13} />
          还原
        </button>
      </div>
      <div className="scorePalette">
        {palettes[field].map((color) => (
          <button
            type="button"
            key={color}
            aria-label={label + " " + color}
            aria-pressed={selected === color}
            onClick={() => choose(color)}
          >
            <span style={{ backgroundColor: color }} />
          </button>
        ))}
        <div className="scoreCustom">
          <Pipette size={15} aria-hidden="true" />
          <input
            type="color"
            aria-label={"自定义" + label}
            value={selected || (paper ? "#edf7ff" : "#4e7293")}
            onChange={(e) => choose(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}

export function ScoreAppearance() {
  return (
    <section className="scoreAppearance">
      <h4>乐谱卡配色</h4>
      <NoteCard
        example
        note={{
          demo: true,
          elapsedMs: 2000,
          mood: "心疼",
          aside: "好想坐在你身边。陪你歇一会儿。",
          intent: "先给你一点安慰。",
        }}
      />
      <ScoreColor field="scoreBackground" />
      <ScoreColor field="scoreText" />
    </section>
  );
}

export function NoteSettings() {
  return (
    <div className="form device noteSettings">
      <h4>角色内心</h4>
      <p>
        点聊天里的五线谱，展开或收起角色独白。点这轮的文字气泡，还可以查看心情和回复意图。语音只朗读聊天正文。
      </p>
      <label>
        展示方式
        <select
          aria-label="思考链展示方式"
          value={db.noteMode}
          onChange={(e) => {
            db.noteMode = e.target.value as NoteMode;
            void save();
          }}
        >
          <option value="collapsed">默认折叠</option>
          <option value="expanded">默认展开</option>
          <option value="hidden">隐藏并停止生成</option>
        </select>
      </label>
      <ScoreAppearance />
      <p>
        秒数是从开始等待到收到回复的时间。独白是公开的虚构角色描写，本机演示使用预设文案。模型未返回描写时只显示正文。开启后可能增加少量用量。
      </p>
      <p>卡片随聊天记录保存在本机并纳入备份。隐藏后已有卡片仍会保留。</p>
    </div>
  );
}
