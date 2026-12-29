import { promisifyRequest } from "idb-keyval";
import { db, save, warn, restoreArchive } from "./store";
import { mediaKey, store, StalePage } from "./persistence";
import { parseLook, isPhoto } from "./looks";
import { emptyMind, maintain } from "./mind";
import { readNote } from "./roleNote";
import { baseUrl } from "./routing";

const encoder = new TextEncoder();
const preferences = ["ese:sidebar", "ese:heart", "ese:totalListeningMs"];
type Part = {
  key: string;
  size: number;
  type?: string;
  filename?: string;
  added?: number;
  value?: unknown;
};
type Snapshot = {
  created: number;
  skipMusic: boolean;
  data: typeof db;
  prefs: Record<string, string | null>;
  parts: Part[];
};
export type Restore = { snapshot: Snapshot; files: Map<string, unknown> };

function check(ok: unknown): asserts ok {
  if (!ok) throw Error("备份损坏或版本不支持，未导入");
}
function cryptoAPI() {
  if (!crypto.subtle) throw Error("加密需要 HTTPS 或本机安全环境");
  return crypto.subtle;
}
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const api = cryptoAPI();
  const material = await api.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return api.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function createBackup(
  password: string,
  remote = false,
  skipMusic = false,
) {
  if ((password && password.trim().length < 10) || (remote && !password))
    throw Error("加密密码至少 10 位，请妥善保管");
  if (warn || !(await save())) throw Error("请先解决本机存档问题，再备份");
  const parts: Part[] = [];
  const files: BlobPart[] = [];
  // IDB returns all media in a single transaction, including imported font buffers.
  const data = await store("readonly", async (s) => {
    const main = promisifyRequest<typeof db>(s.get("tide-duet"));
    const keys = (await promisifyRequest(s.getAllKeys()))
      .filter(mediaKey)
      .filter((k) => !skipMusic || k.startsWith("TideFont_"));
    const values = await Promise.all(
      keys.map((k) => promisifyRequest(s.get(k))),
    );
    for (const [i, key] of keys.entries()) {
      const v = values[i];
      if (key.startsWith("ese-audio:")) {
        parts.push({
          key,
          size: v.audio.size,
          type: v.audio.type,
          filename: v.filename,
          added: v.added,
        });
        files.push(v.audio);
      } else if (key.startsWith("TideFont_")) {
        parts.push({ key, size: v.byteLength });
        files.push(v);
      } else parts.push({ key, size: 0, value: v });
    }
    return main;
  });
  const prefs = Object.fromEntries(
    preferences.map((k) => [k, localStorage.getItem(k)]),
  );
  const snapshot: Snapshot = {
    created: Date.now(),
    data,
    prefs,
    parts,
    skipMusic,
  };
  // Credentials live outside db. Also discard obsolete credential fields on migrated archives.
  for (const site of data.pool.sites) Reflect.deleteProperty(site, "keys");
  Reflect.deleteProperty(data, "key");
  const header = encoder.encode(
    JSON.stringify(snapshot, (k, v) =>
      /^(apiKey|headers|token|password|secretKey|authorization)$/i.test(k)
        ? undefined
        : v,
    ),
  );
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, header.length);
  const plain = new Blob(["ESE1", length, header, ...files]);
  if (!password) return plain;
  if (remote && plain.size > 45 * 1024 * 1024)
    throw Error("备份超过 45 MB，未上传。可排除音乐库或直接导出到本机");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(password, salt);
  return new Blob([
    "ESEX",
    salt,
    iv,
    await cryptoAPI().encrypt(
      { name: "AES-GCM", iv },
      key,
      await plain.arrayBuffer(),
    ),
  ]);
}

function validate(s: Snapshot) {
  check(
    s && Number.isSafeInteger(s.created) && s.parts instanceof Array && s.prefs,
  );
  check(
    typeof s.skipMusic === "boolean" &&
      Array.isArray(s.data.people) &&
      s.data.pool.usage &&
      typeof s.data.pool.usage === "object",
  );
  const d = s.data,
    p = d.people[0],
    b = d.mind;
  check(d.people.length === 1 && d.me && b && d.pool && d.sidePaper && d.cards);
  for (const a of [
    p.messages,
    p.notes,
    p.calls,
    d.posts,
    d.couplePosts,
    d.kaomoji.items,
    d.reactions.items,
    d.closet,
    d.materials,
    d.models,
    d.pool.sites,
    d.pool.chain,
    d.meter.days,
    d.meter.recent,
    b.sections.ai,
    b.sections.user,
  ])
    check(Array.isArray(a));
  const defaults = emptyMind();
  for (const k of Object.keys(defaults) as (keyof typeof b)[])
    if (Array.isArray(defaults[k])) check(Array.isArray(b[k]));
  for (const item of b.lore)
    check(typeof item.text === "string" && typeof item.keys === "string");
  for (const item of d.reactions.items)
    check(
      typeof item.name === "string" &&
        (!item.src ||
          /^data:image\/(?:gif|jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(
            item.src,
          )),
    );
  for (const v of Object.values(d.cards)) {
    check(typeof v.tags === "string" && Array.isArray(v.photos));
    for (const photo of [v.cover, ...v.photos])
      check(!photo || /^@(?:cat|[0-9]+)$/.test(photo) || isPhoto(photo));
  }
  for (const t of [
    d.font,
    p.name,
    d.me.name,
    p.bio,
    p.face,
    d.me.face,
    d.sidePaper.image,
  ])
    check(typeof t === "string");
  for (const face of [p.face, d.me.face])
    check(/^\d+$/.test(face) || isPhoto(face));
  check(!d.sidePaper.image || isPhoto(d.sidePaper.image));
  check(
    Number.isFinite(p.last) &&
      Number.isFinite(p.auto) &&
      Number.isFinite(d.delay),
  );
  check(d.noteMode === undefined || ["collapsed", "expanded", "hidden"].includes(d.noteMode));
  for (const m of p.messages) {
    if (m.editedAt !== undefined) check(Number.isSafeInteger(m.editedAt));
    if (m.roleNote !== undefined) {
      check(!m.me && readNote(m.roleNote));
      check(m.roleNote.factId === undefined || Number.isSafeInteger(m.roleNote.factId));
      const duration = m.roleNote.elapsedMs;
      check(duration === undefined || (Number.isSafeInteger(duration) && duration >= 0));
    }
    if (m.noteOf !== undefined) check(!m.me && Number.isSafeInteger(m.noteOf));
    check(
      Number.isSafeInteger(m.t) &&
        typeof m.text === "string" &&
        (!m.img || isPhoto(m.img)),
    );
    if (m.parts !== undefined)
      check(
        m.me && Array.isArray(m.parts) && m.parts.at(-1) === m.t &&
          m.parts.every(Number.isSafeInteger),
      );
    if (m.transfer)
      check(
        Number.isSafeInteger(m.transfer.cents) &&
          typeof m.transfer.note === "string",
      );
  }
  for (const n of p.notes)
    check(typeof n.text === "string" && Number.isFinite(n.t));
  for (const entry of [...b.entries, ...b.summaries, ...b.growth])
    check(Array.isArray(entry.refs));
  for (const item of [...d.posts, ...d.couplePosts])
    check(
      typeof item.text === "string" &&
        Array.isArray(item.comments) &&
        (!item.img || isPhoto(item.img)),
    );
  for (const site of d.pool.sites) {
    baseUrl(site.url);
    check(Array.isArray(site.models));
  }
  for (const item of d.pool.chain) check(Array.isArray(item.roles));
  d.look = parseLook(d.look);
  d.closet = d.closet.map(parseLook);
  for (const k of preferences)
    check(s.prefs[k] === null || typeof s.prefs[k] === "string");
  // Never automatically send a restored conversation to a server from a file.
  d.pool.enabled = false;
  d.endpoint = "";
  b.gateway = false;
  p.auto = 0;
  p.callInterval = 0;
  p.nextCall = 0;
  maintain(d);
}

export async function readBackup(
  file: Blob,
  password: string,
): Promise<Restore> {
  const magic = (b: Blob) => b.slice(0, 4).text();
  if ((await magic(file)) === "ESEX") {
    if (!password) throw Error("请填写此备份的加密密码");
    const prefix = new Uint8Array(await file.slice(4, 32).arrayBuffer());
    const key = await derive(password, prefix.slice(0, 16));
    const bytes = await file.slice(32).arrayBuffer();
    const decrypted = await cryptoAPI()
      .decrypt({ name: "AES-GCM", iv: prefix.slice(16) }, key, bytes)
      .catch(() => {
        throw Error("密码不正确或文件损坏，未导入");
      });
    file = new Blob([decrypted]);
  }
  try {
    check((await magic(file)) === "ESE1");
    const length = new DataView(await file.slice(4, 8).arrayBuffer()).getUint32(
      0,
    );
    let offset = 8 + length;
    check(offset <= file.size);
    const snapshot: Snapshot = JSON.parse(
      await file.slice(8, offset).text(),
      (k, v) => {
        check(!["__proto__", "prototype", "constructor"].includes(k));
        return v;
      },
    );
    validate(snapshot);
    const files = new Map<string, unknown>();
    for (const part of snapshot.parts) {
      const { key, size, type, filename, added, value } = part;
      check(
        mediaKey(key) &&
          (!snapshot.skipMusic || key.startsWith("TideFont_")) &&
          !files.has(key) &&
          Number.isSafeInteger(size) &&
          size >= 0 &&
          offset + size <= file.size,
      );
      const segment = file.slice(offset, offset + size, type);
      offset += size;
      if (key.startsWith("TideFont_")) {
        check(size > 0);
        files.set(key, await segment.arrayBuffer());
      } else if (key.startsWith("ese-audio:")) {
        check(
          size > 0 &&
            typeof filename === "string" &&
            Number.isFinite(added) &&
            key ===
              "ese-audio:ese-disc:file:" + JSON.stringify([filename, size]),
        );
        files.set(key, {
          filename,
          added,
          audio: new Blob([await segment.arrayBuffer()], { type }),
        });
      } else {
        check(size === 0);
        if (key.startsWith("ese-lrc:"))
          check(
            Array.isArray(value) &&
              value.every(
                (x) => typeof x?.text === "string" && Number.isFinite(x.at),
              ),
          );
        else if (key.startsWith("ese-disc:"))
          check(isPhoto((value as { src: string }).src));
        else check(typeof value === "string");
        files.set(key, value);
      }
    }
    check(offset === file.size);
    return { snapshot, files };
  } catch {
    throw Error("文件无效、损坏或版本不支持，原存档未改动");
  }
}

export async function applyBackup({ snapshot, files }: Restore) {
  try {
    await restoreArchive(snapshot.data, files, snapshot.skipMusic);
  } catch (e) {
    throw Error(
      e instanceof StalePage
        ? "存档冲突，请刷新后重新导入"
        : "无法写入，请检查剩余空间。原存档未改动",
    );
  }
  try {
    for (const k of preferences) {
      if (snapshot.skipMusic && k !== "ese:sidebar") continue;
      const v = snapshot.prefs[k];
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    }
  } catch {
    alert("主档已恢复，部分界面偏好无法保存");
  }
  location.reload();
}
