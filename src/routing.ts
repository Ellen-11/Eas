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
  space: "QQ 空间动态",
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
};
export type Turn = { role: string; content: string; image?: string };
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
    .replace(/\/(chat\/completions|messages)$/, "");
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
  h.set("Content-Type", "application/json");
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
export function parseReply(raw: string) {
  const text = raw
    .trim()
    .replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, "")
    .trim();
  let lines: string[],
    memory: unknown = null,
    transfer: unknown,
    returnTransfer = false;
  if (/^\{/.test(text) || /"(?:lines|memory)"\s*:/.test(text)) {
    let obj;
    try {
      obj = JSON.parse(text);
    } catch {
      throw new Failure(502, "模型回复格式不完整");
    }
    if (!Array.isArray(obj.lines))
      throw new Failure(502, "模型回复缺少消息列表");
    lines = obj.lines.filter(
      (v: unknown): v is string => typeof v === "string",
    );
    memory = obj.memory ?? null;
    transfer = obj.transfer;
    returnTransfer = obj.returnTransfer === true;
  } else {
    lines = text.split(/\n+/);
  }
  lines = lines.map((x) => x.trim()).filter(Boolean);
  if (!lines.length) throw new Failure(502, "模型没有返回有效消息");
  if (lines.length > 4)
    lines = [...lines.slice(0, 3), lines.slice(3).join("\n")];
  return { lines, memory, transfer, returnTransfer };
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

class Failure extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}
function failure(e: unknown) {
  if (e instanceof Failure) return e;
  return new Failure(
    0,
    e instanceof Error && e.name === "TimeoutError"
      ? "请求超时"
      : "连接失败，请检查网络或跨域设置",
  );
}
async function request(
  site: Site,
  cred: Credentials,
  key: string,
  path: string,
  signal: AbortSignal,
  seconds: number,
  body?: object,
) {
  try {
    const res = await fetch(baseUrl(site.url) + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: headers(site.protocol, key, cred.headers),
      signal: AbortSignal.any([signal, AbortSignal.timeout(seconds * 1000)]),
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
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
    return await res.json();
  } catch (e) {
    signal.throwIfAborted();
    throw failure(e);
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
    const data = await request(
      site,
      cred,
      cred.keys[0] || "",
      "/models" + page,
      signal,
      20,
    );
    const rows = Array.isArray(data) ? data : data?.data || data?.models;
    if (!Array.isArray(rows)) throw Error("没有识别到模型列表，可手动输入 ID");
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
function fit(rows: Turn[], site: Site, pool: Pool) {
  const system = rows.filter((r) => r.role === "system");
  const rest = rows.filter((r) => r.role !== "system");
  if (!site.window)
    return { system: system.map((r) => r.content).join("\n"), rest };
  const cost = (r: Turn) =>
    Math.ceil(new TextEncoder().encode(r.content).length / 2) +
    8 +
    (r.image ? 1024 : 0);
  let room =
    site.window -
    (pool.tokens || Math.min(1024, Math.floor(site.window / 4))) -
    system.reduce((s, r) => s + cost(r), 0);
  let i = rest.length;
  while (i && cost(rest[i - 1]) <= room) {
    room -= cost(rest[--i]);
  }
  if (i === rest.length)
    throw new Failure(413, "上下文窗口过小，请调整窗口或输出上限");
  return {
    system: system.map((r) => r.content).join("\n"),
    rest: rest.slice(i),
  };
}
async function invoke(
  site: Site,
  model: string,
  cred: Credentials,
  key: string,
  { system, rest }: ReturnType<typeof fit>,
  pool: Pool,
  signal: AbortSignal,
) {
  let path = "/chat/completions",
    body: object;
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
      contents: rest.map((r) => ({
        role: r.role === "assistant" ? "model" : "user",
        parts: [
          { text: r.content },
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
    body = {
      model,
      ...(system ? { system } : {}),
      max_tokens:
        pool.tokens || Math.min(1024, Math.floor((site.window || 4096) / 4)),
      ...opts,
      messages: rest.map((r) => ({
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
          content: r.image
            ? [
                { type: "text", text: r.content },
                { type: "image_url", image_url: { url: r.image } },
              ]
            : r.content,
        })),
      ],
    };
  }
  const json = await request(site, cred, key, path, signal, pool.timeout, body);
  const result =
    site.protocol === "gemini"
      ? json.candidates?.[0]?.content?.parts
          ?.filter((x: any) => !x.thought)
          .map((x: any) => x.text)
          .join("")
      : site.protocol === "anthropic"
        ? json.content?.map((x: any) => x.text).join("")
        : json.choices?.[0]?.message?.content;
  if (typeof result !== "string" || !result.trim())
    throw new Failure(502, "没有收到文字回复");
  return result.trim();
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
        input = fit(rows, site, pool);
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
            );
            signal.throwIfAborted();
            if (["chat", "voice", "care", "vision"].includes(role))
              parseReply(result);
            if (role === "memory") parseMemory(result);
            count.success++;
            count.last = "成功";
            count.until = 0;
            count.streak = 0;
            return result;
          } catch (e) {
            signal.throwIfAborted();
            last = failure(e);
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
