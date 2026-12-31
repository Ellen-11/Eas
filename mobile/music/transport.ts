import { Buffer } from "buffer";

// Private port of the packaged service page. Only Android handles network I/O.
let port: MessagePort;
let serial = 0;
const waiting = new Map<number, (message: Reply) => void>();
type Reply = {
  id: number;
  error?: string;
  status: number;
  body: string;
  cookies: string[];
  location?: string;
};
export function connect(channel: MessagePort, run: (input: string) => void) {
  port = channel;
  port.onmessage = (e) => {
    const message = JSON.parse(e.data);
    if (typeof message.command === "string") run(message.command);
    else waiting.get(message.id)?.(message);
  };
}
export function send(data: unknown) {
  port.postMessage(JSON.stringify(data));
}
export function call(data: object, timeout = 15000) {
  return new Promise<Reply>((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => {
      waiting.delete(id);
      reject(new DOMException("请求超时", "TimeoutError"));
    }, timeout);
    waiting.set(id, (message) => {
      clearTimeout(timer);
      waiting.delete(id);
      if (message.error) reject(new Error(message.error));
      else resolve(message);
    });
    send({ ...data, id });
  });
}
export async function request(
  url: string,
  init: RequestInit & { timeout: number },
) {
  const r = await call(
    {
      op: "http",
      url,
      method: init.method ?? "GET",
      headers: init.headers,
      body: init.body?.toString(),
    },
    init.timeout,
  );
  const headers = new Headers();
  if (r.location) headers.set("Location", r.location);
  const response = new Response(
    [204, 205, 304].includes(r.status)
      ? null
      : Uint8Array.from(Buffer.from(r.body, "base64")),
    { status: r.status, headers },
  );
  Object.defineProperty(response.headers, "getSetCookie", {
    value: () => r.cookies,
  });
  return response;
}
