import { useState } from "react";
import { db, editMessage, stamp, warn, type Message } from "./store";
import "./messageEditor.css";

export function MessageEditor({
  message,
  cancel,
  saved,
}: {
  message: Message;
  cancel: () => void;
  saved: () => void;
}) {
  const [value, setValue] = useState(message.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const changed = value.trim() !== "" && value.trim() !== message.text;
  return (
    <form
      className="form messageEditor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (saving || !changed) return;
        const form = e.currentTarget;
        setSaving(true);
        const ok = await editMessage(message, value);
        if (!form.isConnected) return;
        setSaving(false);
        if (ok) saved();
        else setError(warn || "修改未保存，请重试。");
      }}
    >
      <label>
        <span>
          {message.me ? "我" : db.people[0].name} · {stamp(message.t)}
        </span>
        <textarea
          autoFocus
          aria-label="消息内容"
          rows={4}
          value={value}
          readOnly={saving}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || saving) return;
            if (e.key === "Escape") cancel();
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
      </label>
      <small>只修改这一条消息，换行会保留在同一个气泡里。</small>
      {error && <div role="alert">{error}</div>}
      <div className="row">
        <button
          type="button"
          className="soft"
          onClick={cancel}
          disabled={saving}
        >
          取消
        </button>
        <button type="submit" className="primary" disabled={saving || !changed}>
          {saving ? "正在保存…" : "保存修改"}
        </button>
      </div>
    </form>
  );
}
