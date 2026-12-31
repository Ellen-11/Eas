import { useRef, useState } from "react";
import { Search } from "lucide-react";
import { Face } from "./avatar";
import { clock, date, db, type Person } from "./store";
import "./records.css";

export function Records({
  p,
  close,
  jump,
}: {
  p: Person;
  close: () => void;
  jump: (index: number) => void;
}) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const term = query.trim();
  const results = [];
  if (term) {
    // Escape literal searches such as "[转账]" before capturing each match.
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(${escaped})`, "iu");
    for (let i = p.messages.length - 1; i >= 0; i--) {
      const m = p.messages[i];
      if (pattern.test(m.text))
        results.push({ i, m, parts: m.text.split(pattern) });
    }
  }

  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing && !query) close();
      }}
    >
      <div
        className="modal recordsModal"
        role="dialog"
        aria-label="搜索聊天记录"
      >
        <div className="historyBar">
          <div className="historySearch form grow">
            <Search size={17} />
            <input
              type="search"
              autoFocus
              autoComplete="off"
              aria-label="搜索聊天记录"
              placeholder="搜索聊天记录"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (list.current) list.current.scrollTop = 0;
              }}
            />
          </div>
          <button aria-label="关闭" title="关闭" onClick={close}>
            取消
          </button>
        </div>
        <div role="status" className="historySummary">
          {term &&
            (results.length
              ? `找到 ${results.length} 条消息`
              : "没有找到相关消息")}
        </div>
        {!!results.length && (
          <div className="historyScroll" ref={list}>
            {results.map(({ i, m, parts }) => (
              <button
                key={i}
                className="record"
                onClick={() => jump(i)}
                title="定位到原消息"
              >
                <Face p={m.me ? db.me : p} size={36} />
                <span className="historyContent grow">
                  <span className="historyMeta">
                    <strong>{m.me ? db.me.name || "我" : p.nickname || p.name}</strong>
                    <time>
                      {date(m.t)} {clock(m.t)}
                    </time>
                  </span>
                  <span className="historyText">
                    {parts.map((text, index) =>
                      index % 2 ? <mark key={index}>{text}</mark> : text,
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
