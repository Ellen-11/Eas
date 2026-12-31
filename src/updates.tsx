import { updateEvent } from "./requestLog";
import type { McpAuth } from "./mcpAuth";
import { useSyncExternalStore } from "react";
import { db, key, setKey, warn } from "./store";
import { vault, type Credentials } from "./routing";
import release from "../mobile/release.json";
import "./updates.css";

declare global {
  interface Window {
    eseNative?: (action: string, args?: { value: string }) => void;
  }
}

type Release = { name: string; notes: string };
type Status = {
  current: Release;
  next?: Release;
  install?: boolean;
  label: string;
};
export const native = window.eseNative;
let status: Status = {
  current: release,
  label: native ? "正在检查更新" : "本机预览无法安装安卓更新",
};
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
let restored: ((value: string) => void) | undefined;
if (native)
  window.addEventListener("eseMessage", (e) => {
    const data = (e as CustomEvent<string>).detail;
    if (data.startsWith("request:")) return updateEvent(data.slice(8));
    if (data.startsWith("status:")) {
      status = JSON.parse(data.slice(7));
      listeners.forEach((fn) => fn());
    } else if (data.startsWith("credentials:")) restored?.(data.slice(12));
  });

type ToolSecret = string | McpAuth;
const toolKeys = new Map<string, {url: string; secret: ToolSecret}>();
export function readToolKey(id: string) {
  const entry = toolKeys.get(id);
  return entry && entry.url === toolUrl(id) ? entry.secret : "";
}
export function changeToolKey(id: string, secret: ToolSecret) {
  const url = toolUrl(id);
  if (url && secret) toolKeys.set(id, {url, secret});
  else toolKeys.delete(id);
  persistKeys();
}
function toolUrl(id: string) {
  return id === "search" ? db.searchUrl : db.mcpServices.find(s => s.id === id)?.url;
}

type Stored = {
  tools?: [string, string, string][];
  mcp?: [string, string, McpAuth][];
  sites?: [string, string, Credentials][];
  gateway?: [string, string];
};
export async function restoreKeys() {
  if (!native || warn) return;
  const raw = await new Promise<string>((resolve) => {
    restored = resolve;
    native("restore");
    setTimeout(() => resolve("{}"), 5000);
  });
  restored = undefined;
  try {
    const saved: Stored = JSON.parse(raw);
    for (const [id, url, creds] of saved.sites ?? []) {
      if (db.pool.sites.some((s) => s.id === id && s.url === url))
        vault.set(id, creds);
    }
    for (const [id, url, secret] of saved.tools ?? []) {
      if (url && toolUrl(id) === url) toolKeys.set(id, {url, secret});
    }
    for (const [id, url, auth] of saved.mcp ?? []) {
      if (id !== "search" && url && toolUrl(id) === url)
        toolKeys.set(id, {url, secret: auth});
    }
    if (db.mind.gateway && saved.gateway?.[0] === db.endpoint)
      setKey(saved.gateway[1]);
  } catch {
    alert("无法读取已保存的密钥");
  }
}
export function persistKeys() {
  if (!native || warn) return;
  const saved: Stored = { sites: [] };
  for (const site of db.pool.sites) {
    const credentials = vault.get(site.id);
    if (credentials) saved.sites!.push([site.id, site.url, credentials]);
  }
  for (const [id, {url, secret}] of toolKeys) {
    if (url !== toolUrl(id) || !secret) continue;
    // Keep legacy Bearer strings readable on rollback. Never interpret a
    // structured credential as a Bearer token in an older client.
    if (typeof secret === "string") (saved.tools ??= []).push([id, url, secret]);
    else (saved.mcp ??= []).push([id, url, secret]);
  }
  if (key && db.mind.gateway) saved.gateway = [db.endpoint, key];
  native("store", { value: JSON.stringify(saved) });
}
export function startUpdates() {
  if (!warn) native?.("ready");
}
export function UpdatePanel() {
  const { current, next, label, install } = useSyncExternalStore(
    subscribe,
    () => status,
  );
  return (
    <section className="eseUpdate">
      <h3>当前版本　{current.name}</h3>
      <p role="status">{warn || label}</p>
      {native && (
        <>
          {install && (
            <button onClick={() => native("install")}>继续安装</button>
          )}
          <button
            disabled={!!warn || label.startsWith("正在")}
            onClick={() => native("updates")}
          >
            检查更新
          </button>
        </>
      )}
      <h3>更新日志</h3>
      {next && (
        <p>
          {next.name}　{next.notes}
        </p>
      )}
      <p>
        {current.name}　{current.notes}
      </p>
    </section>
  );
}
