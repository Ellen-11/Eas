import { useEffect, useRef, useState } from "react";
import { ChevronRight, Minus, Plus, Search } from "lucide-react";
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
    throw Error(problem);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error(problem);
  return url.href;
}

async function post(
  url: string,
  headers: Record<string, string>,
  data: unknown,
  signal: AbortSignal,
) {
  const response = await fetch(endpoint(url), {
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
  if (response.status === 401) {
    const challenge = response.headers.get("WWW-Authenticate") ?? "";
    if (/resource_metadata\s*=|authorization_uri\s*=/i.test(challenge))
      throw Error("服务要求 OAuth 授权，请先获取访问令牌");
    throw Error("鉴权失败（401），请检查鉴权方式和凭据是否有效");
  }
  if (response.status === 403)
    throw Error("没有访问权限（403），请检查服务授权范围");
  if (!response.ok)
    throw Error("请求失败（" + response.status + "），请检查地址和密钥");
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
    const r = await post(
      url,
      { Authorization: "Bearer " + secret },
      { query: query.trim() },
      signal,
    );
    const data = await r.json();
    if (!Array.isArray(data.results))
      throw Error("请使用兼容 Tavily 的搜索接口");
    const items = data.results.filter(
      (row: Result) =>
        typeof row?.title === "string" &&
        typeof row.url === "string" &&
        /^https?:\/\//i.test(row.url),
    );
    setResults(items);
    return items.length ? "" : "没有找到结果";
  }
  return (
    <div className="networkTools">
      {config ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (!secret) throw Error("请填写 API 密钥");
              db.searchUrl = endpoint(url);
              if (!(await save())) throw Error("未能保存，请检查本机存储");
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
          <label>
            API 密钥
            <input
              type="password"
              autoComplete="new-password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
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

// Streamable HTTP may return a JSON-RPC result or a stream of SSE messages.
async function rpcResult(response: Response, id: number) {
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    const json = await response.json();
    if (json.id === id && json.result) return json.result;
    throw Error("MCP 请求未成功，请检查服务配置");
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
        if (msg.id !== id) continue;
        if (!msg.result) throw Error("MCP 服务返回错误");
        return msg.result;
      }
      if (done) throw Error("MCP 服务未返回结果");
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

async function inspect(url: string, auth: McpAuth, signal: AbortSignal) {
  const headers: Record<string, string> = {
    ...authHeaders(auth),
    Accept: "application/json, text/event-stream",
  };
  const call = (method: string, id?: number, params?: object) =>
    post(url, headers, { jsonrpc: "2.0", method, id, params }, signal);
  const first = await call("initialize", 1, {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "ESE", version: release.name },
  });
  const init = await rpcResult(first, 1);
  if (!/^\d{4}-\d\d-\d\d$/.test(init.protocolVersion))
    throw Error("服务未返回有效的 MCP 协议版本");
  headers["MCP-Protocol-Version"] = init.protocolVersion;
  const session = first.headers.get("Mcp-Session-Id");
  if (session) headers["Mcp-Session-Id"] = session;
  await call("notifications/initialized");
  if (!init.capabilities?.tools) return "连接成功";
  const result = await rpcResult(await call("tools/list", 2), 2);
  if (!Array.isArray(result.tools)) throw Error("未能读取工具列表");
  return (
    "连接成功 · " +
    (result.tools.map((t: { name: string }) => t.name).join("、") || "暂无工具")
  );
}

export function McpPanel() {
  const [editing, pick] = useState<McpService>();
  if (editing)
    return <ServiceEditor service={editing} close={() => pick(undefined)} />;
  return (
    <div className="networkTools">
      {db.mcpServices.map((s) => (
        <button key={s.id} className="serviceRow" onClick={() => pick(s)}>
          {s.name}
          <ChevronRight size={18} />
        </button>
      ))}
      <button onClick={() => pick({ id: uid(), name: "", url: "" })}>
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
        <select
          value={auth.type}
          onChange={(e) => set(emptyAuth(e.target.value as McpAuth["type"]))}
        >
          <option value="none">无需鉴权</option>
          <option value="bearer">Bearer Token</option>
          <option value="apiKey">API Key</option>
          <option value="headers">自定义请求头</option>
        </select>
      </label>
      {auth.type === "bearer" && (
        <label>
          访问令牌
          <input
            type="password"
            autoComplete="new-password"
            value={auth.token}
            onChange={(e) => set({ ...auth, token: e.target.value })}
          />
        </label>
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
                <label>
                  {auth.type === "apiKey" ? "API Key" : "请求头值"}
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={field.value}
                    onChange={(e) => edit("value", e.target.value)}
                  />
                </label>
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

  async function commit(item?: McpService) {
    const previous = db.mcpServices;
    const others = previous.filter((s) => s.id !== service.id);
    db.mcpServices = item ? [...others, item] : others;
    if (!(await save())) {
      db.mcpServices = previous;
      throw Error("未能保存，请检查本机存储");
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
          if (!name.trim()) throw Error("请填写服务名称");
          const address = endpoint(url);
          authHeaders(auth);
          return commit({
            id: service.id,
            name: name.trim(),
            url: address,
            auth: auth.type,
          });
        });
      }}
    >
      <button type="button" data-swipe-back onClick={close}>
        返回
      </button>
      <fieldset disabled={busy}>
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
              setAuth(emptyAuth(auth.type));
            }}
          />
        </label>
        <AuthFields
          auth={auth}
          set={(value) => {
            say("");
            setAuth(value);
          }}
        />
        <div className="row">
          <button
            type="button"
            onClick={() => void run((signal) => inspect(url, auth, signal))}
          >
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
      </fieldset>
      <small role="status">{busy ? "处理中…" : status}</small>
    </form>
  );
}
