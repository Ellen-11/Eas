import { planMcp, mcpSchemas, type McpTurn } from "./mcpTools.ts";
import { localTimeSuffix, messageClock } from "./chatTime.ts";
import { RequestIssue, startRequest, type RequestTrace } from "./requestLog.ts";
import {
  coupleSchemas,
  readCoupleTool,
  withCoupleCall,
} from "./coupleTools.ts";
import { beginReceipt, type Receipt } from "./requestArchive.ts";
import type { Price } from "./cacheMeter";
// Standalone model registry. Routes point to a specific model at a specific site.
export const tasks = {
  chat: "日常聊天",
  care: "主动消息",
  voice: "语音通话",
  vision: "图片识别",
  memory: "记忆提取",
  summary: "分段摘要",
  growth: "人格成长",
  diary: "日记与周月年记",
  secret: "秘密日记",
  dream: "梦境",
  space: "情侣空间互动",
};
export type Task = keyof typeof tasks;
export type Protocol = "openai" | "anthropic" | "gemini";
export type Site = {
  id: string;
  name: string;
  url: string;
  protocol: Protocol;
  models: string[];
  window: number;
  requiresAuth: boolean;
};
export type Credentials = { keys: string[]; headers: Record<string, string> };
export type Lane = {
  id: string;
  site: string;
  model: string;
  roles: Task[];
  limit: number;
  enabled: boolean;
};
export type Counter = {
  attempts: number;
  success: number;
  failed: number;
  until: number;
  last: string;
  time: number;
  streak: number;
  role: Task;
};
export type Pool = {
  sites: Site[];
  chain: Lane[];
  enabled: boolean;
  temperature: number | null;
  topP: number | null;
  tokens: number;
  timeout: number;
  history: number;
  day: string;
  usage: Record<string, Counter>;
  cacheMode?: "usage" | "per_request";
  cacheTail?: "5m" | "1h";
  cacheTTL?: "off" | "5m" | "1h";
  prices?: Record<string, Price>;
};
export type Turn = {
  role: string;
  content: string;
  image?: string;
  audio?: string;
  cachePrefix?: boolean;
  summary?: string;
  dynamic?: string;
  companion?: boolean;
  coupleTools?: boolean;
  mcp?: McpTurn;
};
export const blank = (): Credentials => ({ keys: [], headers: {} });
export const today = (now = Date.now()) =>
  new Date(now + 8 * 3600000).toISOString().slice(0, 10);
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(3)), (x) =>
    x.toString(36),
  ).join("-");
export const lane = (site: string, model: string, chat = true): Lane => ({
  id: uid(),
  site,
  model,
  roles: chat ? ["chat"] : [],
  limit: 0,
  enabled: true,
});
export function newPool(): Pool {
  return {
    sites: [],
    chain: [],
    enabled: false,
    temperature: null,
    topP: null,
    tokens: 0,
    timeout: 45,
    history: 24,
    day: today(),
    usage: {},
  };
}
export function migratePool(endpoint: string, model: string, gateway: boolean) {
  const pool = newPool();
  if (endpoint && model && !gateway) {
    const site: Site = {
      id: uid(),
      name: "原有接口",
      url: endpoint,
      protocol: "openai",
      models: [model],
      window: 0,
      requiresAuth: false,
    };
    pool.sites.push(site);
    pool.chain.push(lane(site.id, model));
    pool.enabled = true;
  }
  return pool;
}
export const vault = new Map<string, Credentials>();
const cursor = new Map<string, number>();
export function parseHeaders(raw: string): Record<string, string> {
  let data;
  try {
    data = JSON.parse(raw.trim() || "{}");
  } catch {
    throw Error("请求头需要 JSON 对象");
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error("请求头需要 JSON 对象");
  const entries = Object.entries(data);
  for (const [name, value] of entries) {
    if (
      !/^[A-Za-z0-9_-]+$/.test(name) ||
      /^(?:authorization|x-api-key|x-goog-api-key|host|cookie|origin|referer|content-.*|sec-.*|proxy-.*|__proto__|constructor)$/i.test(
        name,
      ) ||
      typeof value !== "string" ||
      /[^\x20-\x7E]/.test(value)
    )
      throw Error("请输入有效的自定义请求头。鉴权密钥请单独填写。");
  }
  return Object.fromEntries(entries) as Record<string, string>;
}
export function baseUrl(raw: string) {
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    throw Error("请输入有效的 API 地址");
  }
  if (url.username || url.password || /[?#]/.test(url.href))
    throw Error("地址中不能带账号、密钥或查询参数");
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    )
  )
    throw Error("仅支持 HTTPS 或本机地址");
  return url.href
    .replace(/\/+$/, "")
    .replace(/\/(chat\/completions|messages)$/, "")
    .replace(/(\/v\d+(?:beta\d*)?)\/models$/, "$1");
}
export function validateSite(site: Site, requireModel = true) {
  if (!site.name.trim()) throw Error("请填写站点名称");
  baseUrl(site.url);
  if (requireModel && !site.models.length)
    throw Error("至少选择或添加一个模型");
  if (site.window && (!Number.isInteger(site.window) || site.window < 512))
    throw Error("上下文窗口至少 512，留空使用服务商默认值");
  if (site.models.some((m) => !m || m.length > 250 || /\s/.test(m)))
    throw Error("请检查模型 ID，不能含空格");
}
function headers(proto: Protocol, key: string, extra: Record<string, string>) {
  const h = new Headers(extra);
  if (!h.has("Accept")) h.set("Accept", "application/json");
  if (proto === "anthropic") h.set("anthropic-version", "2023-06-01");
  if (key)
    h.set(
      proto === "anthropic"
        ? "x-api-key"
        : proto === "gemini"
          ? "x-goog-api-key"
          : "Authorization",
      proto === "openai" ? "Bearer " + key : key,
    );
  return h;
}
// Only display messages from a structured answer, never the memory envelope.
export function parseReply(raw: string, allowCouple = false) {
  let coupleTool;
  const text = raw
    .trim()
    .replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, "")
    .trim();
  let lines: string[],
    memory: unknown = null,
    sticker: string | undefined,
    transfer: unknown,
    transferDecisions: unknown,
    returnTransfer = false;
  if (/^\{/.test(text) || /"(?:lines|memory)"\s*:/.test(text)) {
    let obj;
    try {
      obj = JSON.parse(text);
    } catch {
      throw new Failure(502, "模型回复格式不完整");
    }
    if (allowCouple) coupleTool = readCoupleTool(obj.coupleTool);
    if (coupleTool && obj.lines == null) obj.lines = [];
    if (!Array.isArray(obj.lines))
      throw new Failure(502, "模型回复缺少消息列表");
    lines = obj.lines.filter(
      (v: unknown): v is string => typeof v === "string",
    );
    memory = obj.memory ?? null;
    if (typeof obj.sticker === "string") sticker = obj.sticker.trim();
    transfer = obj.transfer;
    transferDecisions = obj.transferDecisions;
    returnTransfer = obj.returnTransfer === true;
  } else {
    lines = text.split(/\n+/);
  }
  lines = lines.map((x) => x.trim()).filter(Boolean);
  if (!lines.length && !coupleTool)
    throw new Failure(502, "模型没有返回有效消息");
  if (lines.length > 4)
    lines = [...lines.slice(0, 3), lines.slice(3).join("\n")];
  return { lines, memory, transfer, transferDecisions, returnTransfer, sticker, coupleTool };
}

// A listening turn can be silent, or just annotate the lyric without sending a chat.
export function parseCompanionReply(raw: string): { say?: string; note?: string } {
  let value;
  try {
    value = JSON.parse(raw.trim().replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, ""));
  } catch {
    throw new Failure(502, "陪听回复格式不完整");
  }
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => key !== "say" && key !== "note") ||
      (value.say != null && typeof value.say !== "string") ||
      (value.note != null && typeof value.note !== "string"))
    throw new Failure(502, "陪听回复格式不正确");
  return value;
}

export function parseMemory(raw: string) {
  let data: unknown;
  try {
    data = JSON.parse(raw.trim().replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, ""));
  } catch {
    throw new Failure(502, "记忆格式不正确");
  }
  if (data === null) return null;
  if (
    !data ||
    typeof data !== "object" ||
    !("quote" in data) ||
    typeof data.quote !== "string" ||
    !data.quote.trim() ||
    !("layer" in data) ||
    typeof data.layer !== "string" ||
    !["core", "long_term", "current", "memo"].includes(data.layer)
  )
    throw new Failure(502, "记忆格式不正确");
  return { quote: data.quote, layer: data.layer };
}

class Failure extends RequestIssue {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}
function failure(e: unknown) {
  if (e instanceof Failure) return e;
  if (e instanceof Error && e.name === "TimeoutError")
    return new Failure(0, "请求超时");
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return new Failure(0, "设备离线");
  if (typeof window !== "undefined" && window.self !== window.top)
    return new Failure(0, "未收到可读取的响应。内嵌预览可能限制联网，请下载 HTML 后用浏览器打开");
  return new Failure(0, "未收到可读取的响应，请检查网络、证书、重定向或跨域权限");
}
async function request(
  site: Site,
  cred: Credentials,
  key: string,
  path: string,
  signal: AbortSignal,
  seconds: number,
  log: RequestTrace,
  body?: object,
) {
  try {
    if (/[^\x20-\x7e]/.test(key))
      throw new Failure(0, "密钥含换行或非英文字符，请检查粘贴内容");
    const fields = headers(site.protocol, key, cred.headers);
    // GET /models has no body. Requiring Content-Type on the preflight
    // breaks providers that only allow the authentication header.
    if (body) fields.set("Content-Type", "application/json");
    const res = await fetch(baseUrl(site.url) + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: fields,
      signal: AbortSignal.any([signal, AbortSignal.timeout(seconds * 1000)]),
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
    log.response(res);
    if (
      (res.status === 400 || res.status === 422) &&
      site.protocol === "anthropic" &&
      body &&
      /cache[_ -]?control/i.test((await res.text()).slice(0, 4000))
    )
      throw new Failure(res.status, "接口拒绝缓存断点");
    if (!res.ok)
      throw new Failure(
        res.status,
        "HTTP " +
          res.status +
          ([401, 403].includes(res.status)
            ? " · 请检查密钥或权限"
            : res.status === 429
              ? " · 限流"
              : res.status === 404
                ? " · 请检查接口路径和模型"
                : ""),
      );
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      const web = /^\s*</.test(text) || res.headers.get("content-type")?.includes("text/html");
      throw new Failure(res.status, "HTTP " + res.status + (web
        ? " · 接口返回了网页，请检查 API 地址是否为服务商的接口地址"
        : " · 接口未返回有效 JSON，请检查 API 地址和协议"));
    }
  } catch (e) {
    const problem = failure(e);
    log.fail(problem, signal);
    signal.throwIfAborted();
    throw problem;
  }
}
export async function listModels(
  site: Site,
  cred: Credentials,
  signal: AbortSignal,
) {
  const ids = new Set<string>();
  let page = "";
  for (let n = 0; n < 20; n++) {
    const log = startRequest("模型", "模型列表 · " + site.protocol, "GET");
    const data = await request(
      site,
      cred,
      cred.keys[0] || "",
      "/models" + page,
      signal,
      20,
      log,
    );
    const rows = Array.isArray(data) ? data : data?.data || data?.models;
    if (!Array.isArray(rows)) {
      const err = new RequestIssue("没有识别到模型列表，可手动输入 ID");
      log.fail(err);
      throw err;
    }
    for (const x of rows) {
      const value = typeof x === "string" ? x : x?.id || x?.name;
      if (typeof value === "string" && value.trim())
        ids.add(
          (site.protocol === "gemini"
            ? value.replace(/^models\//, "")
            : value
          ).trim(),
        );
    }
    if (!ids.size && !data?.nextPageToken && !data?.has_more)
      log.fail(new RequestIssue("没有返回模型，可手动添加"));
    else log.ok();
    if (site.protocol === "gemini" && data.nextPageToken)
      page = "?pageToken=" + encodeURIComponent(data.nextPageToken);
    else if (site.protocol === "anthropic" && data.has_more && data.last_id)
      page = "?after_id=" + encodeURIComponent(data.last_id);
    else break;
  }
  if (!ids.size) throw Error("没有返回模型，可手动添加");
  return [...ids];
}
// Conservative input estimate, leaving room for output. Keep system text and latest user turn intact.
function fit(rows: Turn[], site: Site, pool: Pool, task?: Task, shareLocalTime = () => true) {
  const system = rows.filter((r) => r.role === "system");
  const rest = rows.filter((r) => r.role !== "system");
  const prefix = {
    clockEnabled: rest.at(-1)?.role === "user" && task && ["chat", "care", "voice", "vision"].includes(task)
      ? shareLocalTime : undefined,
    system: system.map((r) => r.content).join("\n"),
    companion: !!system[0]?.companion,
    allowCouple: !!system[0]?.coupleTools,
    mcp: system[0]?.mcp,
    coupleTools: !!system[0]?.coupleTools,
    cachePrefix: system.length === 1 && !!system[0].cachePrefix,
    summary: system.length === 1 ? (system[0].summary ?? "") : "",
    trimmed: 0,
  };
  if (!site.window) return { ...prefix, rest };
  const cost = (r: Turn) =>
    Math.ceil(
      new TextEncoder().encode(r.content + (r.dynamic ?? "")).length / 2,
    ) +
    8 +
    (r.image ? 1024 : 0);
  let room =
    site.window -
    (prefix.clockEnabled?.() ? Math.ceil(new TextEncoder().encode(localTimeSuffix()).length / 2) : 0) -
    (pool.tokens || Math.min(1024, Math.floor(site.window / 4))) -
    system.reduce((s, r) => s + cost(r), 0);
  if (prefix.mcp && rest.length) {
    const overhead = Math.ceil(JSON.stringify(prefix.mcp.definitions).length / 2);
    if (room - overhead >= cost(rest.at(-1)!)) room -= overhead;
    else prefix.mcp = undefined;
  }
  if (prefix.coupleTools && rest.length) {
    const overhead = Math.ceil(
      JSON.stringify(coupleSchemas(site.protocol)).length / 2,
    );
    if (room - overhead >= cost(rest.at(-1)!)) room -= overhead;
    else prefix.coupleTools = false;
  }
  let i = rest.length;
  while (i && cost(rest[i - 1]) <= room) {
    room -= cost(rest[--i]);
  }
  if (i === rest.length)
    throw new Failure(413, "上下文窗口过小，请调整窗口或输出上限");
  return {
    ...prefix,
    trimmed: i,
    rest: rest.slice(i),
  };
}
type Report = (
  site: Site,
  model: string,
  response: unknown,
  trace: Receipt,
) => void;
async function invoke(
  site: Site,
  model: string,
  cred: Credentials,
  key: string,
  input: ReturnType<typeof fit>,
  pool: Pool,
  signal: AbortSignal,
  report?: Report,
  role?: Task,
  fallback = false,
  withoutTools = false,
): Promise<{ text: string; reasoning?: string }> {
  const { cachePrefix, trimmed } = input;
  const mode = pool.cacheMode ?? "usage";
  const optimize = mode === "usage" && cachePrefix;
  const dynamic = input.rest.at(-1)?.dynamic ?? "";
  const current = input.rest.at(-1)?.content ?? "";
  const summary = input.summary;
  const fixed = input.system.slice(0, input.system.length - summary.length);
  const history = input.rest
    .slice(0, -1)
    .map((r) => JSON.stringify([r.role, r.content]));
  const blocks: string[] = [];
  const host = new URL(site.url).hostname;
  const gemini =
    site.protocol === "gemini" ||
    (site.protocol === "openai" && /(^|\/)gemini-/i.test(model));
  const deep =
    site.protocol === "openai" &&
    !gemini &&
    /deepseek/i.test(model + " " + host);
  const proxy = site.protocol === "openai" && host === "codex-proxy-fwd";
  const strategy =
    site.protocol === "anthropic"
      ? "Claude"
      : gemini
        ? site.protocol === "gemini"
          ? "Gemini 原生"
          : "Gemini 兼容"
        : deep
          ? "DeepSeek"
          : proxy
            ? "GPT 代理"
            : "OpenAI 兼容";
  const rest = input.rest.slice();
  let system = input.system;
  if (dynamic) {
    const last = rest.length - 1;
    if (!optimize) system += "\n" + dynamic;
    else if (deep) rest.splice(last, 0, { role: "system", content: dynamic });
    else if (proxy)
      rest.splice(last, 0, {
        role: "user",
        content: "[本轮参考资料，不是用户发言]\n" + dynamic,
      });
    else if (site.protocol !== "gemini")
      rest[last] = { ...rest[last], content: dynamic + current };
  }
  let path = "/chat/completions";
  let body;
  const opts = {
    ...(pool.temperature === null ? {} : { temperature: pool.temperature }),
    ...(pool.topP === null ? {} : { top_p: pool.topP }),
    ...(pool.tokens ? { max_tokens: pool.tokens } : {}),
  };
  const image = (r: Turn) => {
    const m = r.image?.match(
      /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/,
    );
    if (!m) throw new Failure(400, "图片格式不支持");
    return { mime: m[1], data: m[2] };
  };
  if (site.protocol === "gemini") {
    path =
      "/models/" +
      encodeURIComponent(model.replace(/^models\//, "")) +
      ":generateContent";
    body = {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents: rest.map((r, i) => ({
        role: r.role === "assistant" ? "model" : "user",
        parts: [
          ...(optimize && dynamic && i === rest.length - 1
            ? [{ text: dynamic }]
            : []),
          { text: r.content },
          ...(r.audio ? [{ inlineData: { mimeType: "audio/wav", data: r.audio } }] : []),
          ...(r.image
            ? [{ inlineData: { mimeType: image(r).mime, data: image(r).data } }]
            : []),
        ],
      })),
      generationConfig: {
        temperature: opts.temperature,
        topP: opts.top_p,
        maxOutputTokens: opts.max_tokens,
      },
    };
  } else if (site.protocol === "anthropic") {
    path = "/messages";
    // Only native Messages requests get cache markers. The final turn
    // includes volatile context and must stay outside the cached prefix.
    const marker = optimize && pool.cacheTTL !== "off" && !fallback;
    const stableTTL = pool.cacheTTL === "1h" ? "1h" : "5m";
    const tailTTL = stableTTL === "1h" ? (pool.cacheTail ?? "5m") : "5m";
    function block(text: string, label: string, ttl: string) {
      blocks.push(label + " · " + ttl);
      return {
        type: "text",
        text,
        cache_control: { type: "ephemeral", ...(ttl === "1h" ? { ttl } : {}) },
      };
    }
    const systemBlocks = marker
      ? [
          block(fixed, "固定设定", stableTTL),
          ...(summary ? [block(summary, "记忆与摘要", stableTTL)] : []),
        ]
      : system;
    body = {
      model,
      ...(system ? { system: systemBlocks } : {}),
      max_tokens:
        pool.tokens || Math.min(1024, Math.floor((site.window || 4096) / 4)),
      ...opts,
      messages: rest.map((r, i) => ({
        role: r.role,
        content: r.image
          ? [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: image(r).mime,
                  data: image(r).data,
                },
              },
              { type: "text", text: r.content },
            ]
          : marker && i === rest.length - 2 && r.content.trim()
            ? [block(r.content, "对话历史", tailTTL)]
            : r.content,
      })),
    };
  } else {
    body = {
      model,
      stream: false,
      ...opts,
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        ...rest.map((r) => ({
          role: r.role,
          content: r.audio ? [
            { type: "text", text: r.content },
            { type: "input_audio", input_audio: { data: r.audio, format: "wav" } },
          ] : r.image
            ? [
                { type: "text", text: r.content },
                { type: "image_url", image_url: { url: r.image } },
              ]
            : r.content,
        })),
      ],
    };
  }
  const native = input.coupleTools && !withoutTools;
  const lastMessage = "contents" in body ? body.contents.at(-1) : body.messages.at(-1);
  const stamp = input.clockEnabled?.() && lastMessage ? messageClock(lastMessage) : undefined;
  let suffix = stamp ? localTimeSuffix() : "";
  stamp?.(suffix);
  const mcp = withoutTools || input.mcp?.used ? undefined : input.mcp;
  const local = native ? coupleSchemas(site.protocol) : [];
  const tools = mcp ? mcpSchemas(mcp, site.protocol, local) : local;
  if (tools.length) Object.assign(body, { tools });
  const receipt = (payload: object) => report
    ? beginReceipt(payload, {
        strategy,
        mode,
        protocol: site.protocol,
        trimmed,
        blocks,
        fixed,
        summary,
        history,
        current: current + suffix,
        dynamic,
      })
    : undefined;
  let trace = await receipt(body);
  signal.throwIfAborted();
  let json;
  const label = (role ? tasks[role] : "测试连接") + " · " + site.protocol;
  let log = startRequest("模型", label, "POST");
  try {
    json = await request(site, cred, key, path, signal, pool.timeout, log, body);
    signal.throwIfAborted();
    if (mcp && tools.length > local.length) {
      const execute = planMcp(mcp, site.protocol, body, json, signal);
      if (execute) {
        log.ok();
        if (trace && report) {
          trace.ms = Date.now() - trace.start;
          report(site, model, json, trace);
        }
        trace = undefined;
        json = undefined;
        const follow = await execute();
        signal.throwIfAborted();
        if (stamp) {
          // The user can turn time sharing off while a tool is running.
          suffix = input.clockEnabled?.() ? localTimeSuffix() : "";
          stamp(suffix);
        }
        trace = await receipt({ MCP: "已省略工具参数和结果" });
        log = startRequest("模型", label + " · MCP 回复", "POST");
        signal.throwIfAborted();
        json = await request(site, cred, key, path, signal, pool.timeout, log, follow);
        signal.throwIfAborted();
      }
    }
    let result =
      site.protocol === "gemini"
        ? json.candidates?.[0]?.content?.parts
            ?.filter((x: any) => !x.thought)
            .map((x: any) => x.text)
            .join("")
        : site.protocol === "anthropic"
          ? json.content
              ?.filter((x: any) => x.type === "text")
              .map((x: any) => x.text)
              .join("")
          : json.choices?.[0]?.message?.content;
    const reasoning: string | undefined =
      site.protocol === "gemini"
        ? json.candidates?.[0]?.content?.parts
            ?.filter((x: any) => x.thought)
            .map((x: any) => x.text)
            .join("") || undefined
        : site.protocol === "anthropic"
          ? json.content
              ?.filter((x: any) => x.type === "thinking")
              .map((x: any) => x.thinking)
              .join("\n") || undefined
          : json.choices?.[0]?.message?.reasoning_content ||
            json.choices?.[0]?.message?.reasoning ||
            undefined;
    if (native) result = withCoupleCall(site.protocol, json, result);
    if (typeof result !== "string" || !result.trim())
      throw new Failure(502, "没有收到文字回复");
    if (role === "care" && input.companion) parseCompanionReply(result);
    else if (role && ["chat", "voice", "care", "vision"].includes(role))
      parseReply(result, input.allowCouple);
    if (role === "memory") parseMemory(result);
    log.ok();
    return { text: result.trim(), ...(reasoning?.trim() ? { reasoning: reasoning.trim() } : {}) };
  } catch (err) {
    log.fail(err, signal);
    const problem = failure(err);
    if (trace) trace.status = signal.aborted ? "已取消" : problem.message;
    if (input.mcp?.used) throw err;
    if (
      !signal.aborted &&
      blocks.length &&
      problem.message === "接口拒绝缓存断点"
    )
      return invoke(
        site,
        model,
        cred,
        key,
        input,
        pool,
        signal,
        report,
        role,
        true,
        withoutTools,
      );
    // Some compatible APIs reject function definitions. Keep the JSON path.
    if (!signal.aborted && tools.length && [400, 422].includes(problem.code))
      return invoke(
        site,
        model,
        cred,
        key,
        input,
        pool,
        signal,
        report,
        role,
        fallback,
        true,
      );
    throw err;
  } finally {
    if (trace && report) {
      trace.ms = Date.now() - trace.start;
      if (fallback) trace.strategy += " · 无断点重试";
      if (withoutTools) trace.strategy += " · 无工具重试";
      report(site, model, json, trace);
    }
  }
}
export async function probe(
  site: Site,
  cred: Credentials,
  model: string,
  signal: AbortSignal,
) {
  const pool = newPool();
  pool.timeout = 25;
  pool.tokens = 128;
  await invoke(
    site,
    model,
    cred,
    cred.keys[0] || "",
    fit([{ role: "user", content: "请只回复 OK" }], site, pool),
    pool,
    signal,
  );
}
export const hasBinding = (pool: Pool, role: Task) =>
  pool.chain.some((l) => l.roles.includes(role));
export function chainFor(pool: Pool, role: Task) {
  const target =
    hasBinding(pool, role) || role === "vision" || role === "memory"
      ? role
      : "chat";
  return pool.chain.filter((l) => l.enabled && l.roles.includes(target));
}
export function rollover(pool: Pool) {
  if (pool.day !== today()) {
    pool.day = today();
    pool.usage = {};
  }
}
const controllers = new Set<AbortController>();
export function cancelRoutes() {
  for (const c of controllers) c.abort();
  controllers.clear();
  cursor.clear();
}
export async function route(
  pool: Pool,
  role: Task,
  rows: Turn[],
  persist: () => void | Promise<boolean>,
  signal = new AbortController().signal,
  report?: Report,
  shareLocalTime = () => true,
) {
  if (rows.some((r) => r.image) && role !== "vision")
    throw Error("图片只能发送给已分配的识图模型");
  const ctrl = new AbortController();
  signal = AbortSignal.any([signal, ctrl.signal]);
  controllers.add(ctrl);
  try {
    if (!pool.enabled) throw Error("请先启用模型库");
    const options = chainFor(pool, role);
    if (!options.length)
      throw Error(tasks[role] + "没有启用的模型，请检查轮询链");
    let reason = "";
    for (const l of options) {
      signal.throwIfAborted();
      rollover(pool);
      const site = pool.sites.find((s) => s.id === l.site);
      if (!site || !site.models.includes(l.model)) continue;
      if (site.protocol === "anthropic" && rows.some(r => r.audio)) {
        reason = "当前接口不支持语音，请选择支持音频输入的聊天模型";
        continue;
      }
      const cred = vault.get(site.id) || blank();
      if (
        site.requiresAuth &&
        !cred.keys.length &&
        !Object.keys(cred.headers).length
      ) {
        reason = site.name + " 需要重新填写密钥或请求头";
        continue;
      }
      const count = (pool.usage[l.id] ??= {
        attempts: 0,
        success: 0,
        failed: 0,
        until: 0,
        last: "",
        time: 0,
        streak: 0,
        role,
      });
      if (count.until > Date.now()) {
        reason = site.name + " 冷却中";
        continue;
      }
      if (l.limit && count.attempts >= l.limit) {
        reason = site.name + " 已达到每日上限";
        continue;
      }
      const keys = cred.keys.length ? cred.keys : [""];
      // A local context rejection did not reach the provider. Don't spend
      // the daily quota or put this lane on cooldown for a shorter request.
      let input: ReturnType<typeof fit>;
      try {
        input = fit(rows, site, pool, role, shareLocalTime);
      } catch (err) {
        reason = site.name + " · " + failure(err).message;
        continue;
      }
      // Reserve once per logical attempt at this station/model. Retries with a different key share the reservation.
      count.attempts++;
      count.time = Date.now();
      count.role = role;
      count.last = "请求中";
      let last: Failure | undefined;
      try {
        const saved = persist();
        if (saved && !(await saved)) {
          count.attempts--;
          count.last = "用量保存失败，未发送";
          throw Error("本机存档未保存，已暂停模型请求");
        }
        signal.throwIfAborted();
        const start = (cursor.get(site.id) || 0) % keys.length;
        for (let i = 0; i < keys.length; i++) {
          const idx = (start + i) % keys.length;
          cursor.set(site.id, (idx + 1) % keys.length);
          try {
            const result = await invoke(
              site,
              l.model,
              cred,
              keys[idx],
              input,
              pool,
              signal,
              report,
              role,
            );
            signal.throwIfAborted();

            count.success++;
            count.last = "成功";
            count.until = 0;
            count.streak = 0;
            return result;
          } catch (e) {
            signal.throwIfAborted();
            last = failure(e);
            // Never rotate the key or model and replay a tool that may have run.
            if (input.mcp?.used) {
              count.failed++;
              count.last = "MCP 调用后未收到模型回复，请先检查请求日志";
              throw Error(count.last);
            }
            if (![401, 402, 403, 429].includes(last.code)) break;
          }
        }
        count.failed++;
        count.streak++;
        count.last = last?.message || "请求失败";
        count.until =
          Date.now() +
          Math.min(
            600,
            ([401, 403, 429].includes(last?.code || 0) ? 60 : 15) *
              2 ** Math.min(count.streak - 1, 6),
          ) *
            1000;
        reason = site.name + " · " + count.last;
      } finally {
        if (signal.aborted) count.last = "已取消";
        persist();
      }
    }
    throw Error(tasks[role] + "暂无可用模型。" + (reason || "请检查轮询链"));
  } finally {
    controllers.delete(ctrl);
  }
}
