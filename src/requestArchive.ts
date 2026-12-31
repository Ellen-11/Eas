import type { Sample } from "./cacheMeter";

export type Layout = {
  strategy: string;
  mode: "usage" | "per_request" | "gateway";
  protocol: string;
  trimmed: number;
  blocks: string[];
  fixed: string;
  summary: string;
  history: string[];
  current: string;
  dynamic: string;
};
type Stamp = { bytes: number; hash?: string };
export type Receipt = Pick<
  Layout,
  "strategy" | "mode" | "protocol" | "trimmed" | "blocks"
> & {
  id: string;
  start: number;
  ms: number;
  status: string;
  fixed: Stamp;
  summary: Stamp;
  history: Stamp;
  historyRows: number;
  dynamicBytes: number;
  currentBytes: number;
  historyKeys: string[];
};
const encoder = new TextEncoder();
const previews = new Map<string, string>();
let enabled = false;
export function previewEnabled() {
  return enabled;
}
export function setPreview(enabledNow: boolean) {
  enabled = enabledNow;
  if (!enabled) previews.clear();
}
export function previewFor(id: string) {
  return previews.get(id);
}

function capture(id: string, body: object) {
  const clean = JSON.stringify(
    body,
    (key, value) => {
      if (key === "input_audio" || (key === "inlineData" && value?.mimeType?.startsWith("audio/")))
        return "[语音已省略]";
      if (key === "image_url" || key === "inlineData" || key === "source")
        return "[图片已省略]";
      if (typeof value !== "string") return value;
      return value
        .replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/gi, "[图片已省略]")
        .replace(
          /\b(?:sk-|AIza)[\w-]{8,}|Bearer\s+[^\s"]+|(?:api[_ -]?key|password|token|密钥|密码)\s*["']?\s*[:=：]\s*["']?[^"\s,}]+/gi,
          "[已隐藏]",
        );
    },
    2,
  );
  previews.set(
    id,
    clean.length > 64000
      ? clean.slice(0, 32000) + "\n…省略…\n" + clean.slice(-32000)
      : clean,
  );
  if (previews.size > 100) previews.delete(previews.keys().next().value!);
}
async function stamp(text: string): Promise<Stamp> {
  const bytes = encoder.encode(text);
  if (globalThis.crypto?.subtle) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return {
        bytes: bytes.length,
        hash: Array.from(new Uint8Array(digest), (x) =>
          x.toString(16).padStart(2, "0"),
        ).join(""),
      };
    } catch {
      /* A missing digest must never block chat. */
    }
  }
  return { bytes: bytes.length };
}
export async function beginReceipt(
  body: object,
  layout: Layout,
): Promise<Receipt> {
  const { strategy, mode, protocol, trimmed, blocks, history } = layout;
  const id = Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-");
  if (enabled) capture(id, body);
  const [fixed, summary, prior, ...keys] = await Promise.all(
    [layout.fixed, layout.summary, history.join("\n"), ...history].map(stamp),
  );
  return {
    id,
    strategy,
    mode,
    protocol,
    trimmed,
    blocks,
    fixed,
    summary,
    history: prior,
    historyRows: history.length,
    historyKeys: keys.map((k) => k.hash?.slice(0, 24) ?? ""),
    currentBytes: encoder.encode(layout.current).length,
    dynamicBytes: encoder.encode(layout.dynamic).length,
    start: Date.now(),
    ms: 0,
    status: "成功",
  };
}
export function diagnose(row: Sample, rows: Sample[]) {
  const r = row.trace;
  if (!r) return ["旧记录没有前缀指纹。"];
  const notes: string[] = [];
  if (r.status !== "成功") notes.push(r.status + "。");
  if (r.mode === "per_request")
    notes.push("按次模式未加缓存断点，服务商仍可能自动复用。");
  if (r.mode === "gateway")
    notes.push("只看到发往网关的消息，上游前缀由网关组装。");
  if (row.read == null || !row.input)
    notes.push("缺少可计算的用量，无法判断命中率。");
  else if (row.read === 0) notes.push("接口报告本次读取为零。");
  if (r.trimmed)
    notes.push("为适应上下文窗口，已裁去 " + r.trimmed + " 条历史。");
  const old = rows.find(
    (x) =>
      x.site === row.site &&
      x.model === row.model &&
      x.task === row.task &&
      x.trace &&
      x.trace.start < r.start &&
      x.trace.status === "成功",
  )?.trace;
  if (!old) notes.push("没有同站点、模型和任务的上一次成功请求可比较。");
  else if (!r.fixed.hash || !old.fixed.hash)
    notes.push("当前环境无法比较指纹。");
  else {
    const gap = Math.max(0, Math.floor((r.start - old.start - old.ms) / 1000));
    notes.push("与上次成功请求间隔 " + gap + " 秒。");
    if (
      r.strategy !== old.strategy ||
      r.mode !== old.mode ||
      r.protocol !== old.protocol ||
      r.blocks.join() !== old.blocks.join()
    )
      notes.push("请求策略、协议或缓存断点发生变化。");
    if (old.fixed.hash !== r.fixed.hash)
      notes.push("固定前缀变化，检查人格、常驻设定或表情库。");
    else if (old.summary.hash !== r.summary.hash)
      notes.push("固定前缀相同，记忆或摘要发生变化。");
    else {
      let n = 0;
      while (
        n < old.historyKeys.length &&
        old.historyKeys[n] &&
        old.historyKeys[n] === r.historyKeys[n]
      )
        n++;
      notes.push("固定前缀和摘要相同，历史开头连续匹配 " + n + " 条。");
      if (n < old.historyKeys.length)
        notes.push(
          "历史从第 " + (n + 1) + " 条开始变化，可能发生窗口滚动或记录修订。",
        );
    }
    if (old.blocks.some((b) => gap >= (b.endsWith("1h") ? 3600 : 300)))
      notes.push("间隔已达到部分断点的有效期。");
  }
  if (row.read === 0) notes.push("也可能是前缀太短、首次写入或服务商未复用。");
  return notes;
}
