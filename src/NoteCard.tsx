import { ChevronDown, MessageCircleHeart } from "lucide-react";
import { active } from "./mind";
import { db, save, type Message } from "./store";
import type { RoleNote, NoteMode } from "./roleNote";
import "./noteCard.css";

function Description({ note }: { note: RoleNote }) {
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
    <div className="roleDescription">
      <strong>
        <MessageCircleHeart size={16} />
        心情 · {note.mood}
      </strong>
      <p>“{note.aside}”</p>
      {fact && (
        <div>
          <b>关联记忆</b>
          {fact.text}
        </div>
      )}
      <div>
        <b>回复意图</b>
        {note.intent}
      </div>
      <small>{note.demo ? "本机演示" : "AI 生成"} · 虚构角色描写</small>
    </div>
  );
}

export function NoteCard({ note }: { note: RoleNote }) {
  return (
    <details className="roleNote" open={db.noteMode === "expanded"}>
      <summary
        onClick={({ currentTarget }) => {
          const card = currentTarget.closest("details");
          const log = currentTarget.closest(".log");
          if (!card || card.open || !log) return;
          const atEnd = log.scrollHeight - log.clientHeight - log.scrollTop < 6;
          requestAnimationFrame(() => {
            if (!card.open) return;
            // Keep the last reply visible without scrolling past a tall description.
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
        <MessageCircleHeart size={15} />
        <span>角色内心</span>
        <ChevronDown size={14} />
      </summary>
      <Description note={note} />
    </details>
  );
}

export function MessageNote({ message }: { message: Message }) {
  const note =
    message.roleNote ??
    (message.noteOf !== undefined
      ? db.people[0].messages.find((m) => m.t === message.noteOf)?.roleNote
      : undefined);
  return note ? <Description note={note} /> : null;
}

export function NoteSettings() {
  return (
    <div className="form device noteSettings">
      <h4>角色内心</h4>
      <p>
        每轮聊天可附一张心情卡片。点「角色内心」展开，或点这轮的任意文字气泡查看。语音只朗读聊天正文。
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
      <div className="noteExample">
        <small>卡片示例</small>
        <Description
          note={{
            demo: true,
            mood: "心疼",
            aside: "好想坐在你身边，陪你歇一会儿。",
            intent: "先给你一点安慰。",
          }}
        />
      </div>
      <p>
        卡片是公开的角色描写，不代表模型内部推理。模型未返回描写时只显示正文。开启后可能增加少量用量。
      </p>
      <p>卡片随聊天记录保存在本机并纳入备份。隐藏后已有卡片仍会保留。</p>
    </div>
  );
}
