// A bounded, in-memory log. Never store a URL, body, header, or raw exception.
export const sources = ["模型", "联网搜索", "MCP", "应用更新"] as const;
type Source = (typeof sources)[number];
export type Entry = {
  id: number;
  time: number;
  source: Source;
  action: string;
  method: "GET" | "POST" | "本地";
  status?: number;
  format?: string;
  ms?: number;
  result: "请求中" | "成功" | "失败" | "已取消";
  reason?: string;
};

let counter = 0;
let entries: Entry[] = [];
const listeners = new Set<() => void>();
function publish(next: Entry[]) {
  entries = next;
  listeners.forEach((fn) => fn());
}
export const requestLog = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  read: () => entries,
  clear: () => publish([]),
};

// Only use with locally composed, non-sensitive messages.
export class RequestIssue extends Error {}

function reason(err: unknown, status?: number) {
  if (err instanceof Error && err.name === "TimeoutError") return "请求超时";
  if (err instanceof SyntaxError) return "响应不是有效的 JSON";
  if (err instanceof RequestIssue) return err.message;
  if (status && status >= 400) return httpReason(status);
  if (status) return "无法读取或解析响应";
  return typeof navigator !== "undefined" && navigator.onLine === false
    ? "设备离线"
    : "未收到可读取的响应，请检查网络、证书、重定向或跨域权限";
}
export function httpReason(status: number) {
  switch (status) {
    case 400:
      return "请求参数或会话无效";
    case 401:
      return "鉴权失败，请检查密钥或令牌";
    case 402:
      return "请检查账户余额或额度";
    case 403:
      return "没有访问权限";
    case 404:
      return "未找到接口，请检查服务地址";
    case 405:
      return "接口不支持此请求方法";
    case 413:
      return "请求内容过大";
    case 415:
      return "接口不支持此内容格式";
    case 422:
      return "服务无法处理请求参数";
    case 429:
      return "请求受限，请检查频率或额度";
    default:
      return status >= 500 ? "服务端错误" : "请求未成功";
  }
}

export function startRequest(
  source: Source,
  action: string,
  method: Entry["method"],
) {
  const entry: Entry = {
    source,
    action,
    method,
    id: ++counter,
    time: Date.now(),
    result: "请求中",
  };
  const start = performance.now();
  publish([entry, ...entries.slice(0, 99)]);
  let status: number | undefined;
  let format: string | undefined;
  function finish(result: Entry["result"], detail?: string) {
    const i = entries.findIndex((e) => e.id === entry.id);
    if (i < 0 || entries[i].result !== "请求中") return;
    const next = entries.slice();
    next[i] = {
      ...entry,
      status,
      format,
      result,
      reason: detail,
      ms: Math.round(performance.now() - start),
    };
    publish(next);
  }
  return {
    response(res: Response) {
      status = res.status;
      const type = res.headers
        ?.get?.("content-type")
        ?.split(";")[0]
        .toLowerCase();
      if (type === "text/event-stream") format = "SSE";
      if (type === "text/html") format = "HTML";
      if (type?.includes("json")) format = "JSON";
    },
    ok: () => finish("成功"),
    fail(err: unknown, signal?: AbortSignal) {
      const error = signal?.aborted ? signal.reason : err;
      if (error instanceof Error && error.name === "AbortError")
        finish("已取消");
      else finish("失败", reason(error, status));
    },
    nativeEnd(code: number, problem?: string) {
      if (code > 0 && code <= 599) status = code;
      if (problem)
        finish(
          "失败",
          problem === "http" && status ? httpReason(status) : problem,
        );
      else finish("成功");
    },
  };
}
export type RequestTrace = ReturnType<typeof startRequest>;

// Native updates are serialized by MainActivity. Only accept known event codes.
let update: RequestTrace | undefined;
const actions = new Map([
  ["manifest", "检查版本"],
  ["apk", "下载安装包"],
  ["web", "下载网页更新"],
]);
const issues = new Map([
  ["http", "http"],
  ["timeout", "请求超时"],
  ["dns", "域名解析失败"],
  ["tls", "安全连接失败"],
  ["verify", "更新校验失败"],
  ["network", "连接或下载失败"],
  ["manifest", "更新清单格式错误"],
]);
export function updateEvent(data: string) {
  const [event, value, error] = data.split(":");
  const action = actions.get(value);
  if (event === "start" && action)
    update = startRequest("应用更新", action, "GET");
  if (event === "end" && update) {
    update.nativeEnd(
      Number(value),
      error ? (issues.get(error) ?? "更新失败") : undefined,
    );
    update = undefined;
  }
}
