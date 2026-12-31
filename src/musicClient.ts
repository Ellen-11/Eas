import type { Command, Commands, Platform } from "./musicProtocol";

declare global {
  interface Window {
    eseMusic?: (command: string) => void;
  }
}
let serial = 0;
const pending = new Map<
  number,
  (response: { result: unknown; error?: string }) => void
>();
window.addEventListener("eseMusicResult", (e) => {
  const response = JSON.parse((e as CustomEvent<string>).detail);
  pending.get(response.serial)?.(response);
});

export function musicRequest<T extends keyof Commands>(
  source: Platform,
  op: T,
  args: Omit<Command, "source" | "op"> = {},
): Promise<Commands[T]> {
  return new Promise((resolve, reject) => {
    if (!window.eseMusic)
      return reject(new Error("请使用新版安卓 App 打开在线音乐"));
    const id = ++serial;
    const timeout = setTimeout(
      () => {
        pending.delete(id);
        reject(new Error("音乐服务请求超时，请重试"));
      },
      op === "poll" ? 90000 : 50000,
    );
    pending.set(id, ({ result, error }) => {
      pending.delete(id);
      clearTimeout(timeout);
      if (error) reject(new Error(error));
      else resolve(result as Commands[T]);
    });
    window.eseMusic(JSON.stringify({ serial: id, source, op, ...args }));
  });
}
