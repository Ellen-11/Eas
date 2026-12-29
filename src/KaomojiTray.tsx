import { useState } from "react";
import { useBackStep } from "./androidBack";
import { Plus, Trash2 } from "lucide-react";
import { db, save } from "./store";
import type { Kaomoji } from "./reactions";

export function KaomojiTray({ insert }: { insert: (text: string) => void }) {
  const { items } = db.kaomoji;
  const [manage, setManage] = useState(false);
  const [editing, setEditing] = useState<Kaomoji>();
  const [text, setText] = useState("");
  const [mood, setMood] = useState("");
  const [error, setError] = useState("");
  useBackStep(!!editing || manage, () => {
    if (editing) setEditing(undefined);
    else setManage(false);
  }, "tray");

  function edit(item: Kaomoji) {
    setEditing(item);
    setText(item.text);
    setMood(item.mood);
    setError("");
  }

  if (editing) {
    const adding = !items.includes(editing);
    return (
      <form
        className="kaomojiEditor"
        onSubmit={(e) => {
          e.preventDefault();
          const value = text.trim();
          if (!value) return setError("请填写颜文字");
          if (items.some((item) => item !== editing && item.text === value))
            return setError("这个颜文字已经有了");
          const item = { text: value, mood: mood.trim() };
          if (adding) items.unshift(item);
          else items[items.indexOf(editing)] = item;
          setEditing(undefined);
          setManage(false);
          void save();
        }}
      >
        <div className="reactionNav">
          <button type="button" onClick={() => setEditing(undefined)}>
            取消
          </button>
          <strong>{adding ? "添加颜文字" : "编辑颜文字"}</strong>
          <button type="submit">保存</button>
        </div>
        <input
          autoFocus
          aria-label="颜文字内容"
          placeholder="输入或粘贴颜文字"
          maxLength={80}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
        />
        <input
          aria-label="使用场景"
          placeholder="使用场景（选填），例如撒娇、想念"
          maxLength={40}
          value={mood}
          onChange={(e) => setMood(e.target.value)}
        />
        {error && <small role="alert">{error}</small>}
        {!adding && (
          <button
            type="button"
            className="removeKaomoji"
            onClick={() => {
              if (!confirm("删除这个颜文字？已发送的消息会保留。")) return;
              items.splice(items.indexOf(editing), 1);
              setEditing(undefined);
              setManage(false);
              void save();
            }}
          >
            <Trash2 size={15} />
            删除颜文字
          </button>
        )}
      </form>
    );
  }
  return (
    <>
      <div className="kaomojiGrid">
        {items.map((item) => (
          <button
            key={item.text}
            aria-label={manage ? "编辑颜文字 " + item.text : item.text}
            onClick={() => (manage ? edit(item) : insert(item.text))}
          >
            <span>{item.text}</span>
            {item.mood && <small>{item.mood}</small>}
          </button>
        ))}
      </div>
      <div className="reactionFoot">
        <small>{manage ? "点选编辑或删除" : "点选插入输入框"}</small>
        {!!items.length && (
          <button onClick={() => setManage(!manage)}>
            {manage ? "完成" : "管理"}
          </button>
        )}
        <button onClick={() => edit({ text: "", mood: "" })}>
          <Plus size={16} />
          添加颜文字
        </button>
      </div>
    </>
  );
}
