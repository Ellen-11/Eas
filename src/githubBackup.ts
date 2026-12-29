import { get, set, del } from "idb-keyval";
import { createBackup } from "./backup";
import { store } from "./persistence";

export type Plan = {
  repo: string;
  hours: number;
  remember: boolean;
  skipMusic: boolean;
  token: string;
  password: string;
};
type Device = {
  key: CryptoKey;
  iv: Uint8Array<ArrayBuffer>;
  payload: ArrayBuffer;
};
const deviceKey = "ese-github-device";
const statusKey = "ese:backup-status";
export let plan: Plan = {
  repo: "",
  hours: 0,
  skipMusic: false,
  remember: false,
  token: "",
  password: "",
};
export let busy = false,
  message = "",
  last = 0;
let initialized = false,
  nextTry = 0;
let active: AbortController | undefined;
const channel =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel("ese-backup");
channel?.addEventListener("message", () => {
  void loadPlan();
});

function reset() {
  active?.abort();
  plan = { ...plan, hours: 0, token: "", password: "", remember: false };
  initialized = true;
  message = "";
  last = 0;
}
async function loadPlan() {
  reset();
  const marker = plan;
  try {
    const info = await get<Device>(deviceKey, store);
    if (!info) return;
    const decoded = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: info.iv },
      info.key,
      info.payload,
    );
    if (marker === plan) {
      plan = JSON.parse(new TextDecoder().decode(decoded));
      nextTry = 0;
    }
  } catch {
    message = "无法解锁备份配置，请重新设置";
  }
}
function valid(p: Plan) {
  if (!/^[\w-]+\/[\w.-]+$/.test(p.repo) || /\/\.{1,2}$/.test(p.repo))
    throw Error("请填写 owner/repo 格式的仓库名");
  if (!p.token.trim()) throw Error("请填写 GitHub 令牌");
  if (p.password.trim().length < 10) throw Error("请设置至少 10 位的备份密码");
  if (!crypto.subtle) throw Error("加密备份需要 HTTPS 或本机安全环境");
}
export async function configure(p: Plan) {
  valid(p);
  if (![1, 6, 12, 24, 168].includes(p.hours)) throw Error("请选择备份频率");
  if (p.remember) {
    const key = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const payload = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(JSON.stringify(p)),
    );
    await set(deviceKey, { key, iv, payload }, store);
  } else await del(deviceKey, store);
  reset();
  channel?.postMessage("changed");
  plan = { ...p };
  nextTry = 0;
  await checkBackupDue();
}
export async function disableBackup() {
  reset();
  await del(deviceKey, store);
  channel?.postMessage("changed");
}
function lastSuccess(repo: string) {
  try {
    const v = JSON.parse(localStorage.getItem(statusKey) || "null");
    return v?.repo === repo ? Number(v.time) || 0 : 0;
  } catch {
    return 0;
  }
}
async function upload(p: Plan, signal: AbortSignal) {
  valid(p);
  const api = "https://api.github.com/repos/" + p.repo;
  const headers = {
    Authorization: "Bearer " + p.token.trim(),
    Accept: "application/vnd.github+json",
  };
  const options = {
    headers,
    signal,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  } as const;
  const res = await fetch(api, options);
  if (!res.ok)
    throw Error("仓库检查失败（" + res.status + "），请检查令牌和仓库权限");
  const meta = await res.json();
  if (
    meta.private !== true ||
    meta.full_name?.toLowerCase() !== p.repo.toLowerCase()
  )
    throw Error("只允许备份到指定的 GitHub 私有仓库");
  const file = await createBackup(p.password, true, p.skipMusic);
  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("无法读取备份"));
    reader.readAsDataURL(file);
  });
  const name = new Date().toISOString().replace(/[:.]/g, "-") + ".ese";
  const saved = await fetch(api + "/contents/ese-backups/" + name, {
    ...options,
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "ESE encrypted backup " + name, content }),
  });
  if (!saved.ok)
    throw Error(
      "上传失败（" +
        saved.status +
        "），请检查 Contents 写权限、分支规则和文件大小",
    );
  last = Date.now();
  localStorage.setItem(statusKey, JSON.stringify({ repo: p.repo, time: last }));
  return name;
}

async function run(p: Plan, scheduled: boolean) {
  if (busy) throw Error("正在备份");
  busy = true;
  const job = (active = new AbortController());
  const timeout = setTimeout(() => job.abort(), 120000);
  try {
    const perform = async () => {
      last = lastSuccess(p.repo);
      if (
        scheduled &&
        (p !== plan || !p.hours || Date.now() < last + p.hours * 3600000)
      )
        return;
      message = "正在加密并备份…";
      const name = await upload(p, job.signal);
      message = "已保存到 ese-backups/" + name;
    };
    if (navigator.locks) await navigator.locks.request("ese-github", perform);
    else await perform();
  } catch (e) {
    if (scheduled) nextTry = Date.now() + 15 * 60000;
    message = job.signal.aborted
      ? "备份已取消或超时"
      : e instanceof Error && e.name === "Error"
        ? e.message
        : "备份失败，请检查网络和浏览器权限";
    if (!scheduled) throw Error(message);
  } finally {
    clearTimeout(timeout);
    active = undefined;
    busy = false;
  }
}
export function uploadNow(p: Plan) {
  return run({ ...p }, false);
}
export async function checkBackupDue() {
  if (!initialized) await loadPlan();
  if (plan.hours && !busy && Date.now() >= nextTry) {
    last = lastSuccess(plan.repo);
    if (Date.now() >= last + plan.hours * 3600000) await run(plan, true);
  }
}
export function startBackupTimer() {
  const wake = () => void checkBackupDue();
  wake();
  const timer = setInterval(wake, 60000);
  window.addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  return () => {
    clearInterval(timer);
    window.removeEventListener("online", wake);
    document.removeEventListener("visibilitychange", wake);
  };
}
