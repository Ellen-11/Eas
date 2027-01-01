import { AppSelect } from "./AppSelect";
import { useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { requestLog, sources, type Entry } from "./requestLog";
import "./requestLog.css";

function time(e: Entry) {
  return new Date(e.time).toTimeString().slice(0, 8);
}
function summary(e: Entry) {
  return [
    time(e),
    e.method,
    e.status && "HTTP " + e.status,
    e.format,
    e.ms != null ? e.ms + " ms" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function LogRow({ entry: e }: { entry: Entry }) {
  const [open, toggle] = useState(false);
  const [notice, set] = useState("");
  const title = [e.source, e.action].filter(Boolean).join(" · ");
  async function copy() {
    const text = [title, summary(e), e.result, e.reason]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      set("已复制");
    } catch {
      set("请长按文字复制");
    }
  }
  return (
    <li>
      <button
        className="requestRow"
        aria-expanded={open}
        onClick={() => {
          toggle(!open);
          set("");
        }}
      >
        <span>{title}</span>
        <span>
          {e.result}
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>
      <div className="requestText">
        <small>{summary(e)}</small>
        {e.reason && <p>{e.reason}</p>}
        {open && (
          <div className="requestCopy">
            <span>
              {new Date(e.time).toLocaleDateString()} ·{" "}
              {e.status
                ? "HTTP " + e.status
                : e.method === "本地"
                  ? "未发送"
                  : e.ms == null
                    ? "等待响应"
                    : "无 HTTP 状态码"}
            </span>
            <button onClick={copy}>{notice || "复制日志"}</button>
          </div>
        )}
      </div>
    </li>
  );
}

export function RequestLogPanel() {
  const entries = useSyncExternalStore(requestLog.subscribe, requestLog.read);
  const [failed, filter] = useState(false);
  const [source, pick] = useState("");
  const rows = entries.filter(
    (e) => (!failed || e.result === "失败") && (!source || e.source === source),
  );
  return (
    <div className="requestLog">
      <div className="requestFilters">
        <button aria-pressed={!failed} onClick={() => filter(false)}>
          全部
        </button>
        <button aria-pressed={failed} onClick={() => filter(true)}>
          失败
        </button>
        <AppSelect
          aria-label="请求来源"
          value={source}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">全部来源</option>
          {sources.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </AppSelect>
        <button
          disabled={!entries.length}
          onClick={() => {
            if (confirm("清空全部请求日志？")) requestLog.clear();
          }}
        >
          清空
        </button>
      </div>
      {rows.length ? (
        <ul>
          {rows.map((e) => (
            <LogRow entry={e} key={e.id} />
          ))}
        </ul>
      ) : (
        <p>{failed ? "暂无失败请求" : "暂无请求"}</p>
      )}
    </div>
  );
}
