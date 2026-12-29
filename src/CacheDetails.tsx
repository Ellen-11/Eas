import { useState } from "react";
import { BookOpen, RefreshCcw, Fingerprint } from "lucide-react";
import { clearLayers, layerStats } from "./contextCache";
import {
  diagnose,
  previewEnabled,
  previewFor,
  setPreview,
} from "./requestArchive";
import type { Sample } from "./cacheMeter";

export function LocalLayers() {
  const [, update] = useState(0);
  const rows = layerStats();
  const hits = rows.reduce((n, r) => n + r.hits, 0),
    total = rows.reduce((n, r) => n + r.hits + r.misses, 0);
  return (
    <>
      <div className="modHero">
        <small>本页上下文复用率</small>
        <h2>{total ? ((100 * hits) / total).toFixed(1) + "%" : "—"}</h2>
        <small>
          复用 {hits} 次 · 重建 {total - hits} 次
        </small>
      </div>
      <div className="modCard">
        <div className="modBetween">
          <strong>分层缓存</strong>
          <button
            disabled={!total}
            onClick={() => {
              clearLayers();
              update((x) => x + 1);
            }}
          >
            <RefreshCcw size={14} />
            清空临时缓存
          </button>
        </div>
        {rows.map((r) => (
          <div className="layerEntry" key={r.name}>
            <span>
              {r.name} <small>{r.seconds / 60} 分钟</small>
            </span>
            <b>
              {r.hits + r.misses
                ? ((100 * r.hits) / (r.hits + r.misses)).toFixed(0) + "%"
                : "—"}
            </b>
            <progress max={r.hits + r.misses || 1} value={r.hits} />
            <small>
              {r.hits} 次复用 · {r.misses} 次重建
            </small>
          </div>
        ))}
      </div>
      <small>
        本机复用已整理的聊天资料。内容变化、过期或被遗忘后，下次请求会重新整理。刷新或清空只重置本页缓存和计数，不影响记忆、聊天记录或服务商缓存。
      </small>
    </>
  );
}

export function PreviewToggle({ onChange }: { onChange: () => void }) {
  const [on, change] = useState(previewEnabled);
  return (
    <div className="modCard">
      <label className="modToggle">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setPreview(e.target.checked);
            change(e.target.checked);
            onChange();
          }}
        />
        在本页预览后续请求正文
      </label>
      <small>
        可能含私人对话和人设。预览省略图片和请求头，关闭或刷新即清空。长期留档只保存统计和指纹。
      </small>
    </div>
  );
}

export function ReceiptInfo({
  row,
  rows,
  cost,
}: {
  row: Sample;
  rows: Sample[];
  cost?: number;
}) {
  const r = row.trace;
  if (!r) return <small>旧记录没有请求详情。</small>;
  const wire = previewFor(r.id);
  const parts = [
    ["固定设定", r.fixed.bytes],
    ["记忆摘要", r.summary.bytes],
    ["对话历史", r.history.bytes],
    ["本轮资料", r.dynamicBytes],
    ["当前输入", r.currentBytes],
  ] as const;
  const bytes = parts.reduce((n, x) => n + x[1], 0);
  return (
    <div className="receiptInfo">
      <small>
        {r.strategy} · {r.protocol} ·{" "}
        {r.mode === "usage"
          ? "按量"
          : r.mode === "per_request"
            ? "按次"
            : "网关托管"}{" "}
        · {r.ms} ms
      </small>
      {cost != null && <small>按当前单价估算 ¥{cost.toFixed(6)}</small>}
      <div className="cacheDiagnosis">
        <strong>
          <Fingerprint size={16} />
          前缀诊断
        </strong>
        <small>{diagnose(row, rows).join("")}</small>
      </div>
      <strong>缓存断点</strong>
      <div className="cacheChips">
        {r.blocks.length ? (
          r.blocks.map((b) => <span key={b}>{b}</span>)
        ) : (
          <small>未发送显式断点</small>
        )}
      </div>
      <strong>
        输入构成 <small>按文本字节估算</small>
      </strong>
      {parts.map(
        ([name, value]) =>
          value > 0 && (
            <div key={name} className="sectionBar">
              <span>{name}</span>
              <progress value={value} max={bytes || 1} />
              <b>{((value * 100) / bytes).toFixed(1)}%</b>
            </div>
          ),
      )}
      <details>
        <summary>缓存前缀指纹</summary>
        {(
          [
            ["固定设定", r.fixed],
            ["记忆与摘要", r.summary],
            ["对话历史", r.history],
          ] as const
        ).map(([name, item]) => {
          return (
            item.bytes > 0 && (
              <div key={String(name)}>
                <small>
                  {String(name)} · {item.bytes} B
                </small>
                <code>{item.hash ?? "当前浏览器无法生成指纹"}</code>
              </div>
            )
          );
        })}
      </details>
      {wire && (
        <details>
          <summary>
            <BookOpen size={14} /> 请求正文预览
          </summary>
          <pre>{wire}</pre>
        </details>
      )}
    </div>
  );
}
