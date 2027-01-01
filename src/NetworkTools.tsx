import { AppSelect } from "./AppSelect";
import { McpToolList } from "./McpToolList";
import {
  mcpTurn,
  ruleFor,
  type McpBinding,
  type McpTool,
  type McpToolRules,
} from "./mcpTools";
import { nativeMcpPost, type McpRequest } from "./mcpTransport";
import { SecretField } from "./SecretField";
import {
  startRequest,
  RequestIssue,
  type RequestTrace,
  httpReason,
} from "./requestLog";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Minus, Plus, RefreshCw, Search } from "lucide-react";
import { db, save } from "./store";
import { uid } from "./routing";
import release from "../mobile/release.json";
import { native, readToolKey, changeToolKey } from "./updates";
import {
  authHeaders,
  emptyAuth,
  type McpAuth,
  type McpService,
} from "./mcpAuth";
import "./networkTools.css";

function endpoint(raw: string) {
  const problem = "请输入不含密钥、查询参数或片段的 HTTPS 地址";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new RequestIssue(problem);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new RequestIssue(problem);
  return url.href;
}

async function post(
  url: string,
  headers: Record<string, string>,
  data: McpRequest | { query: string },
  signal: AbortSignal,
  log: RequestTrace,
) {
  const address = endpoint(url);
  const response =
    "jsonrpc" in data && window.eseMcp
      ? await nativeMcpPost(window.eseMcp, address, headers, data, signal)
      : await fetch(address, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
          cache: "no-store",
          signal,
          body: JSON.stringify(data),
          headers: {
            "Content-Type": "application/json",
            ...headers,
          },
        });
  log.response(response);
  if (response.status >= 300 && response.status < 400)
    throw new RequestIssue(
      "服务返回重定向（" + response.status + "），请填写最终的 HTTPS 接口地址",
    );
  if (response.status === 401) {
    const challenge = response.headers.get("WWW-Authenticate") ?? "";
    if (/resource_metadata\s*=|authorization_uri\s*=/i.test(challenge))
      throw new RequestIssue("服务要求 OAuth 授权，请先获取访问令牌");
    throw new RequestIssue("鉴权失败（401），请检查鉴权方式和凭据是否有效");
  }
  if (response.status === 403)
    throw new RequestIssue("没有访问权限（403），请检查服务授权范围");
  if (!response.ok)
    throw new RequestIssue(
      "请求失败（" + response.status + "）" + httpReason(response.status),
    );
  return response;
}

function useRequest() {
  const ref = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, say] = useState("");
  useEffect(() => () => ref.current?.abort(), []);
  async function run(job: (signal: AbortSignal) => Promise<string>) {
    if (ref.current && !ref.current.signal.aborted) return;
    const controller = (ref.current = new AbortController());
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(20000),
    ]);
    setBusy(true);
    say("");
    try {
      const msg = await job(signal);
      if (!signal.aborted) say(msg);
    } catch (e) {
      if (!controller.signal.aborted)
        say(
          signal.aborted
            ? "连接超时"
            : e instanceof TypeError
              ? "连接失败，请检查网络和跨域权限"
              : e instanceof SyntaxError
                ? "服务未返回有效的 JSON"
                : e instanceof Error
                  ? e.message
                  : "请求失败",
        );
    } finally {
      ref.current = null;
      setBusy(false);
    }
  }
  return { run, busy, status, say };
}

function searchKey() {
  const key = readToolKey("search");
  return typeof key === "string" ? key : "";
}

type Result = { title: string; url: string; content: string };
export function SearchPanel() {
  const [url, change] = useState(db.searchUrl);
  const [key, setKey] = useState(searchKey);
  const secret = key.trim();
  const { run, busy, status, say } = useRequest();
  const [config, configure] = useState(!db.searchUrl || !secret);
  const [saved, setSaved] = useState(!!db.searchUrl && !!secret);
  const [query, type] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  async function search(signal: AbortSignal) {
    setResults([]);
    const log = startRequest("联网搜索", "搜索网页", "POST");
    try {
      const r = await post(
        url,
        { Authorization: "Bearer " + secret },
        { query: query.trim() },
        signal,
        log,
      );
      const data = await r.json();
      if (!Array.isArray(data.results))
        throw new RequestIssue("请使用兼容 Tavily 的搜索接口");
      const items = data.results.filter(
        (row: Result) =>
          typeof row?.title === "string" &&
          typeof row.url === "string" &&
          /^https?:\/\//i.test(row.url),
      );
      log.ok();
      setResults(items);
      return items.length ? "" : "没有找到结果";
    } catch (error) {
      log.fail(error, signal);
      throw error;
    }
  }
  return (
    <div className="networkTools">
      {config ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (!secret) throw new RequestIssue("请填写 API 密钥");
              db.searchUrl = endpoint(url);
              if (!(await save()))
                throw new RequestIssue("未能保存，请检查本机存储");
              changeToolKey("search", secret);
              setSaved(true);
              configure(false);
              return "";
            });
          }}
        >
          {saved && (
            <button
              type="button"
              data-swipe-back
              onClick={() => {
                change(db.searchUrl);
                setKey(searchKey());
                configure(false);
                say("");
              }}
            >
              返回搜索
            </button>
          )}
          <h4>搜索 API · Tavily 兼容</h4>
          <label>
            服务地址
            <input
              type="url"
              value={url}
              autoComplete="off"
              placeholder="https://api.tavily.com/search"
              onChange={(e) => {
                change(e.target.value);
                setKey("");
              }}
            />
          </label>
          <SecretField key={url} label="API 密钥" value={key} onChange={setKey} />
          {!native && <small>预览版的密钥仅在本次会话有效</small>}
          <button disabled={busy}>保存</button>
        </form>
      ) : (
        <>
          <form
            className="webQuery"
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) void run(search);
            }}
          >
            <input
              autoFocus
              type="search"
              value={query}
              placeholder="搜索网页"
              onChange={(e) => type(e.target.value)}
            />
            <button disabled={!query.trim() || busy} aria-label="搜索网页">
              <Search size={19} />
            </button>
          </form>
          <button
            disabled={busy}
            onClick={() => {
              configure(true);
              say("");
            }}
          >
            搜索 API 设置
          </button>
          {results.map((r, i) => (
            <section key={i}>
              <a href={r.url} target="_blank" rel="noopener noreferrer">
                {r.title}
              </a>
              {typeof r.content === "string" && <p>{r.content}</p>}
            </section>
          ))}
        </>
      )}
      <small role="status">{busy ? "处理中…" : status}</small>
    </div>
  );
}

function rpcError(code: unknown) {
  const descriptions: Record<number, string> = {
    [-32700]: "服务无法解析请求",
    [-32600]: "请求格式无效",
    [-32601]: "服务不支持此方法",
    [-32602]: "参数无效",
    [-32603]: "服务内部错误",
  };
  if (typeof code !== "number" || !Number.isSafeInteger(code))
    return new RequestIssue("MCP 服务返回错误");
  return new RequestIssue(
    "JSON-RPC " + code + " · " + (descriptions[code] ?? "MCP 服务返回错误"),
  );
}

// Streamable HTTP may return a JSON-RPC result or a stream of SSE messages.
async function rpcResult(response: Response, id: number) {
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    const json = await response.json();
    if (json?.error) throw rpcError(json.error.code);
    if (json?.id === id && json.result) return json.result;
    throw new RequestIssue("MCP 请求未成功，请检查服务配置");
  }
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      text += value ?? "";
      const events = text.split(/\r?\n\r?\n/);
      text = events.pop() ?? "";
      for (const event of events) {
        const payload = event
          .split(/\r?\n/)
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5))
          .join("\n");
        if (!payload) continue;
        const msg = JSON.parse(payload);
        if (msg?.error && (msg.id === id || msg.id == null))
          throw rpcError(msg.error.code);
        if (msg.id !== id) continue;
        if (!msg.result) throw new RequestIssue("MCP 服务返回错误");
        return msg.result;
      }
      if (done) throw new RequestIssue("MCP 服务未返回结果");
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

async function connectMcp(url: string, auth: McpAuth, signal: AbortSignal) {
  let headers: Record<string, string>;
  try {
    endpoint(url);
    headers = {
      ...authHeaders(auth),
      Accept: "application/json, text/event-stream",
    };
  } catch (error) {
    startRequest("MCP", "检查配置", "本地").fail(error);
    throw error;
  }
  async function call(
    method: McpRequest["method"],
    id?: number,
    params?: object,
    requestSignal = signal,
  ) {
    const log = startRequest("MCP", method, "POST");
    try {
      const response = await post(
        url,
        headers,
        { jsonrpc: "2.0", method, id, params },
        requestSignal,
        log,
      );
      if (response.headers.get("content-type")?.includes("text/html")) {
        void response.body?.cancel().catch(() => {});
        throw new RequestIssue("收到网页，请检查 MCP 接口地址或登录要求");
      }
      if (id && !response.body)
        throw new RequestIssue("MCP 服务未返回响应正文");
      const result = id ? await rpcResult(response, id) : undefined;
      if (method === "initialize") {
        if (!/^\d{4}-\d\d-\d\d$/.test(result.protocolVersion))
          throw new RequestIssue("服务未返回有效的 MCP 协议版本");
        headers["MCP-Protocol-Version"] = result.protocolVersion;
        const session = response.headers.get("Mcp-Session-Id");
        if (session) headers["Mcp-Session-Id"] = session;
      }
      if (method === "tools/list" && !Array.isArray(result.tools))
        throw new RequestIssue("未能读取工具列表");
      if (method === "tools/call" && result.isError)
        throw new RequestIssue("MCP 工具执行失败");
      log.ok();
      return result;
    } catch (error) {
      log.fail(error, requestSignal);
      throw error;
    }
  }
  const init = await call("initialize", 1, {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "ESE", version: release.name },
  });
  await call("notifications/initialized");
  if (!init.capabilities?.tools) return;
  let id = 1;
  const tools = new Map<string, McpTool>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await call(
      "tools/list",
      ++id,
      cursor ? { cursor } : undefined,
    );
    for (const tool of page.tools) {
      if (typeof tool?.name === "string" && tool.name.trim())
        tools.set(tool.name, tool);
    }
    cursor = page.nextCursor;
    if (!cursor || typeof cursor !== "string" || cursors.has(cursor)) break;
    cursors.add(cursor);
  } while (cursors.size < 20);
  return {
    tools: [...tools.values()],
    async invoke(name: string, args: object, signal: AbortSignal) {
      const result = await call(
        "tools/call",
        ++id,
        { name, arguments: args },
        signal,
      );
      const text = result.content
        ?.filter((c: any) => c.type === "text")
        .map((c: any) => c.text)
        .join("\n");
      return (
        text || JSON.stringify(result.structuredContent ?? "已执行，无文本结果")
      );
    },
  };
}

// Replacing a service invalidates in-flight discovery and pending tool calls.
const lifetimes = new WeakMap<McpService, AbortController>();
function stopService(service: McpService) {
  lifetimes.get(service)?.abort();
  lifetimes.delete(service);
}

export async function prepareMcp(signal: AbortSignal) {
  const services = db.mcpServices.filter((s) => s.enabled === true);
  const lists = await Promise.all(
    services.map(async (service): Promise<McpBinding[]> => {
      const lifetime = lifetimes.get(service) ?? new AbortController();
      lifetimes.set(service, lifetime);
      const active = () =>
        !lifetime.signal.aborted &&
        db.mcpServices.includes(service) &&
        service.enabled === true &&
        !signal.aborted;
      const deadline = (s: AbortSignal) =>
        AbortSignal.any([lifetime.signal, s, AbortSignal.timeout(20000)]);
      try {
        const session = await connectMcp(
          service.url,
          loadAuth(service),
          deadline(signal),
        );
        if (!session || !active()) return [];
        return session.tools.map((tool) => ({
          service: service.name,
          rule: ruleFor(service.toolRules, tool.name),
          tool,
          active,
          execute: (args, request) =>
            session.invoke(tool.name, args, deadline(request)),
        }));
      } catch {
        // The MCP request has its own log. An unavailable service must not block chat.
        return [];
      }
    }),
  );
  signal.throwIfAborted();
  return mcpTurn(lists.flat());
}

export function McpPanel() {
  const [editing, pick] = useState<McpService>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function toggle(service: McpService) {
    if (saving) return;
    setSaving(true);
    setError("");
    stopService(service);
    const next = { ...service, enabled: service.enabled !== true };
    db.mcpServices = db.mcpServices.map((s) => (s === service ? next : s));
    if (!(await save())) {
      db.mcpServices = db.mcpServices.map((s) => (s === next ? service : s));
      setError("开关未能保存，请检查本机存储");
    }
    setSaving(false);
  }
  if (editing)
    return <ServiceEditor service={editing} close={() => pick(undefined)} />;
  return (
    <div className="networkTools">
      {db.mcpServices.map((s) => (
        <div key={s.id} className="mcpService">
          <button
            type="button"
            className="serviceRow"
            disabled={saving}
            onClick={() => pick(s)}
          >
            {s.name}
          </button>
          <button
            type="button"
            role="switch"
            className="mcpSwitch"
            aria-label={s.name}
            aria-checked={s.enabled === true}
            disabled={saving}
            onClick={() => void toggle(s)}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      ))}
      {error && <small role="alert">{error}</small>}
      <button
        disabled={saving}
        onClick={() => pick({ id: uid(), name: "", url: "" })}
      >
        <Plus size={18} />
        添加 MCP 服务
      </button>
    </div>
  );
}

function loadAuth(service: McpService): McpAuth {
  const secret = readToolKey(service.id);
  // Older services have no auth setting and may have a saved Bearer token.
  const type = service.auth ?? (secret ? "bearer" : "none");
  if (typeof secret === "string" && type === "bearer")
    return { type, token: secret };
  if (typeof secret !== "string" && secret.type === type) return secret;
  return emptyAuth(type);
}

function AuthFields({
  auth,
  set,
}: {
  auth: McpAuth;
  set: (auth: McpAuth) => void;
}) {
  return (
    <>
      <label>
        鉴权方式
        <AppSelect
          value={auth.type}
          onChange={(e) => set(emptyAuth(e.target.value as McpAuth["type"]))}
        >
          <option value="none">无需鉴权</option>
          <option value="bearer">Bearer Token</option>
          <option value="apiKey">API Key</option>
          <option value="headers">自定义请求头</option>
        </AppSelect>
      </label>
      {auth.type === "bearer" && (
        <SecretField
          label="访问令牌"
          value={auth.token}
          onChange={(token) => set({ ...auth, token })}
        />
      )}
      {(auth.type === "headers" || auth.type === "apiKey") && (
        <>
          {auth.fields.map((field, i) => {
            const edit = (key: "name" | "value", value: string) => {
              set({
                ...auth,
                fields: auth.fields.map((f, index) =>
                  index === i ? { ...f, [key]: value } : f,
                ),
              });
            };
            return (
              <div className="mcpHeader" key={i}>
                <label>
                  请求头名称
                  <input
                    value={field.name}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => edit("name", e.target.value)}
                  />
                </label>
                <SecretField
                  key={auth.type + auth.fields.length}
                  label={auth.type === "apiKey" ? "API Key" : "请求头值"}
                  value={field.value}
                  onChange={(value) => edit("value", value)}
                />
                {auth.fields.length > 1 && (
                  <button
                    type="button"
                    aria-label="移除请求头"
                    onClick={() =>
                      set({
                        ...auth,
                        fields: auth.fields.filter((_, index) => index !== i),
                      })
                    }
                  >
                    <Minus size={18} />
                  </button>
                )}
              </div>
            );
          })}
          {auth.type === "headers" && (
            <button
              type="button"
              onClick={() =>
                set({
                  ...auth,
                  fields: [...auth.fields, { name: "", value: "" }],
                })
              }
            >
              <Plus size={18} />
              添加请求头
            </button>
          )}
        </>
      )}
      {!native && auth.type !== "none" && (
        <small>预览版的凭据仅在本次会话有效</small>
      )}
    </>
  );
}

function ServiceEditor({
  service,
  close,
}: {
  service: McpService;
  close: () => void;
}) {
  const [name, rename] = useState(service.name);
  const [url, change] = useState(service.url);
  const [auth, setAuth] = useState(() => loadAuth(service));
  const { run, busy, status, say } = useRequest();

  const [showTools, setShowTools] = useState(false);
  const [tools, setTools] = useState<McpTool[]>();
  const [rules, setRules] = useState<McpToolRules>(service.toolRules ?? {});

  function discover(test: boolean) {
    void run(async (signal) => {
      const session = await connectMcp(url, auth, signal);
      signal.throwIfAborted();
      const list = session?.tools ?? [];
      setTools(list);
      if (!test) return "";
      if (!session) return "连接成功";
      return (
        "连接成功 · " +
        (list.length > 3
          ? list.length + " 个工具"
          : list.map((tool) => tool.name).join("、") || "暂无工具")
      );
    });
  }

  function selectTools() {
    if (showTools) return;
    try {
      endpoint(url);
      authHeaders(auth);
    } catch (error) {
      say(error instanceof Error ? error.message : "请先填写服务地址");
      return;
    }
    say("");
    setShowTools(true);
    if (!tools) discover(false);
  }

  async function commit(item?: McpService) {
    stopService(service);
    const previous = db.mcpServices;
    const others = previous.filter((s) => s.id !== service.id);
    db.mcpServices = !item
      ? others
      : service.url
        ? previous.map((s) => (s.id === service.id ? item : s))
        : [...previous, item];
    if (!(await save())) {
      db.mcpServices = previous;
      throw new RequestIssue("未能保存，请检查本机存储");
    }
    changeToolKey(
      service.id,
      !item || auth.type === "none"
        ? ""
        : auth.type === "bearer"
          ? auth.token.trim()
          : auth,
    );
    close();
    return "";
  }

  return (
    <form
      className="networkTools"
      onChange={() => say("")}
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          if (!name.trim()) {
            setShowTools(false);
            throw new RequestIssue("请填写服务名称");
          }
          const address = endpoint(url);
          authHeaders(auth);
          const item = {
            ...service,
            name: name.trim(),
            url: address,
            auth: auth.type,
          };
          if (Object.keys(rules).length) item.toolRules = rules;
          else delete item.toolRules;
          return commit(item);
        });
      }}
    >
      <div className="mcpTabs">
        <button type="button" data-swipe-back aria-label="返回" onClick={close}>
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          aria-pressed={!showTools}
          disabled={busy}
          onClick={() => {
            setShowTools(false);
            say("");
          }}
        >
          基础设置
        </button>
        <button
          type="button"
          aria-pressed={showTools}
          disabled={busy}
          onClick={selectTools}
        >
          工具
        </button>
        {showTools && (
          <button
            type="button"
            aria-label="刷新工具"
            disabled={busy}
            onClick={() => discover(false)}
          >
            <RefreshCw size={16} />
          </button>
        )}
      </div>
      <fieldset disabled={busy}>
        {showTools ? (
          <>
            {tools && (
              <McpToolList
                tools={tools}
                rules={rules}
                onChange={(next) => {
                  setRules(next);
                  say("");
                }}
              />
            )}
            {tools && (
              <div className="mcpToolSave">
                <button type="submit">保存</button>
              </div>
            )}
          </>
        ) : (
          <>
            <label>
              服务名称
              <input value={name} onChange={(e) => rename(e.target.value)} />
            </label>
            <label>
              服务地址
              <input
                type="url"
                value={url}
                autoComplete="off"
                placeholder="https://…/mcp"
                onChange={(e) => {
                  change(e.target.value);
                  setTools(undefined);
                  setRules({});
                  setAuth(emptyAuth(auth.type));
                }}
              />
            </label>
            <AuthFields
              key={url}
              auth={auth}
              set={(value) => {
                say("");
                setTools(undefined);
                setAuth(value);
              }}
            />
            <div className="row">
              <button type="button" onClick={() => discover(true)}>
                测试连接
              </button>
              <button>保存</button>
              {service.url && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("移除该 MCP 服务？")) void run(() => commit());
                  }}
                >
                  移除
                </button>
              )}
            </div>
          </>
        )}
      </fieldset>
      <small role="status">{busy ? "处理中…" : status}</small>
    </form>
  );
}
