import { useEffect, useRef, useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { db, save } from "./store";
import { uid } from "./routing";
import release from "../mobile/release.json";
import { native, readToolKey, changeToolKey } from "./updates";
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
  key: string,
  data: unknown,
  signal: AbortSignal,
  headers = {},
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
      ...(key && { Authorization: "Bearer " + key }),
    },
  });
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

function useConnection(id: string, initial: string) {
  const [url, change] = useState(initial);
  const [secret, setSecret] = useState(readToolKey(id));
  const fields = (
    <>
      <label>
        服务地址
        <input
          type="url"
          value={url}
          autoComplete="off"
          placeholder={
            id === "search" ? "https://api.tavily.com/search" : "https://…/mcp"
          }
          onChange={(e) => {
            change(e.target.value);
            setSecret("");
          }}
        />
      </label>
      <label>
        {id === "search" ? "API 密钥" : "访问令牌（可选）"}
        <input
          type="password"
          autoComplete="new-password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
      </label>
      {!native && <small>预览版的密钥仅在本次会话有效</small>}
    </>
  );
  return {
    fields,
    url,
    secret: secret.trim(),
    reset() {
      change(initial);
      setSecret(readToolKey(id));
    },
  };
}

async function storeKey(id: string, secret: string) {
  if (!(await save())) throw Error("未能保存，请检查本机存储");
  changeToolKey(id, secret);
}

type Result = { title: string; url: string; content: string };
export function SearchPanel() {
  const { fields, url, secret, reset } = useConnection("search", db.searchUrl);
  const { run, busy, status, say } = useRequest();
  const [config, configure] = useState(!db.searchUrl || !secret);
  const [saved, setSaved] = useState(!!db.searchUrl && !!secret);
  const [query, type] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  async function search(signal: AbortSignal) {
    setResults([]);
    const r = await post(url, secret, { query: query.trim() }, signal);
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
              await storeKey("search", secret);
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
                reset();
                configure(false);
                say("");
              }}
            >
              返回搜索
            </button>
          )}
          <h4>搜索 API · Tavily 兼容</h4>
          {fields}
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

async function inspect(url: string, token: string, signal: AbortSignal) {
  const headers: Record<string, string> = {
    Accept: "application/json, text/event-stream",
  };
  const call = (method: string, id?: number, params?: object) =>
    post(url, token, { jsonrpc: "2.0", method, id, params }, signal, headers);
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

type Service = (typeof db.mcpServices)[number];
export function McpPanel() {
  const [editing, pick] = useState<Service>();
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
function ServiceEditor({
  service,
  close,
}: {
  service: Service;
  close: () => void;
}) {
  const [name, rename] = useState(service.name);
  const { url, fields, secret } = useConnection(service.id, service.url);
  const { run, busy, status } = useRequest();
  return (
    <form
      className="networkTools"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          if (!name.trim()) throw Error("请填写服务名称");
          const item = {
            id: service.id,
            name: name.trim(),
            url: endpoint(url),
          };
          db.mcpServices = [
            ...db.mcpServices.filter((s) => s.id !== item.id),
            item,
          ];
          await storeKey(item.id, secret);
          close();
          return "";
        });
      }}
    >
      <button type="button" data-swipe-back onClick={close}>
        返回
      </button>
      <h4>Streamable HTTP</h4>
      <label>
        服务名称
        <input value={name} onChange={(e) => rename(e.target.value)} />
      </label>
      {fields}
      <div className="row">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run((signal) => inspect(url, secret, signal))}
        >
          测试连接
        </button>
        <button disabled={busy}>保存</button>
        {service.url && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!confirm("移除该 MCP 服务？")) return;
              void run(async () => {
                db.mcpServices = db.mcpServices.filter(
                  (s) => s.id !== service.id,
                );
                await storeKey(service.id, "");
                close();
                return "";
              });
            }}
          >
            移除
          </button>
        )}
      </div>
      <small role="status">{busy ? "处理中…" : status}</small>
    </form>
  );
}
