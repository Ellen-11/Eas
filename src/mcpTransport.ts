import { RequestIssue } from "./requestLog";

export type DiscoveryRequest = {
  jsonrpc: "2.0";
  method: "initialize" | "notifications/initialized" | "tools/list";
  id?: number;
  params?: object;
};

type Call = {
  id: number;
  url: string;
  headers: Record<string, string>;
  rpc: DiscoveryRequest;
};
type Bridge = (message: Call | { id: number }) => void;

declare global {
  interface Window {
    eseMcp?: Bridge;
  }
}

const errors = new Map([
  ["dns", "无法解析 MCP 域名，请检查服务地址和 DNS"],
  ["tls", "MCP 安全连接失败，请检查服务器证书和设备时间"],
  ["timeout", "MCP 连接超时"],
  ["connect", "无法连接 MCP 服务器，请检查地址、端口和网络"],
  ["network", "MCP 网络连接中断，请检查网络和服务状态"],
  ["invalid", "MCP 请求无效，请检查 HTTPS 地址和请求头"],
  ["limit", "MCP 响应超过 2 MB"],
]);

let serial = 0;

// Keep the existing JSON/SSE reader and logging on both transports. The
// per-request ID is independent of the protocol's reusable JSON-RPC ID.
export function nativeMcpPost(
  send: Bridge,
  url: string,
  headers: Record<string, string>,
  rpc: DiscoveryRequest,
  signal: AbortSignal,
) {
  const id = ++serial;
  const prefix = "mcp:" + id + ":";
  return new Promise<Response>((resolve, reject) => {
    signal.throwIfAborted();
    let stream: ReadableStreamDefaultController<Uint8Array> | undefined;
    let closed = false;
    function close(cancel = false) {
      if (closed) return;
      closed = true;
      window.removeEventListener("eseMcpResponse", receive);
      signal.removeEventListener("abort", abort);
      if (cancel) send({ id });
    }
    function fail(error: unknown) {
      close(true);
      if (stream) stream.error(error);
      else reject(error);
    }
    function abort() {
      fail(signal.reason);
    }
    function receive(event: Event) {
      const data = (event as CustomEvent<string>).detail;
      if (typeof data !== "string" || !data.startsWith(prefix)) return;
      const part = data.slice(prefix.length);
      try {
        if (part.startsWith("head:") && !stream) {
          const { status, ...fields } = JSON.parse(part.slice(5));
          const noBody =
            status >= 300 ||
            status === 204 ||
            status === 205 ||
            rpc.method === "notifications/initialized";
          const init = { status, headers: new Headers(fields) };
          if (noBody) {
            resolve(new Response(null, init));
            close();
            return;
          }
          const body = new ReadableStream<Uint8Array>({
            start(controller) {
              stream = controller;
            },
            cancel() {
              close(true);
            },
          });
          resolve(new Response(body, init));
        } else if (part.startsWith("data:") && stream) {
          const bytes = atob(part.slice(5));
          stream.enqueue(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
        } else if (part === "end" && stream) {
          stream.close();
          close();
        } else if (part.startsWith("error:")) {
          fail(new RequestIssue(errors.get(part.slice(6)) ?? "MCP 连接失败"));
        } else {
          fail(new RequestIssue("MCP 响应不完整"));
        }
      } catch {
        fail(new RequestIssue("无法读取 MCP 响应"));
      }
    }
    window.addEventListener("eseMcpResponse", receive);
    signal.addEventListener("abort", abort, { once: true });
    try {
      send({ id, url, headers, rpc });
    } catch {
      close();
      reject(new RequestIssue("无法启动 MCP 连接"));
    }
  });
}
