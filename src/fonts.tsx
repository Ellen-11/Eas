import { AppSelect } from "./AppSelect";
import { useState, useRef } from "react";
import { Upload, Trash2 } from "lucide-react";
import { get, set, del, keys } from "idb-keyval";
import { db, save } from "./store";

const builtins = {
  "sans-serif": "默认黑体",
  serif: "宋体",
  "KaiTi, STKaiti, cursive": "楷体（需设备支持）",
  monospace: "等宽",
};
const prefix = "TideFont_";
const files = new Map<string, string>();
let active: FontFace | undefined;
let problem = "";
let busy = false;
const label = (key: string) => key.slice(key.indexOf(":") + 1);

async function decode(family: string, data: ArrayBuffer | undefined) {
  if (!data) throw Error("找不到本地字体，请重新导入。");
  const face = new FontFace(family, data);
  return await face.load();
}
function activate(id: string, face?: FontFace) {
  if (face) document.fonts.add(face);
  if (active) document.fonts.delete(active);
  active = face;
  db.font = id;
}

export async function restoreFonts() {
  try {
    for (const k of await keys()) {
      if (typeof k === "string" && /^TideFont_[a-z0-9]+:/.test(k))
        files.set(k.split(":")[0], k);
    }
    if (db.font.startsWith(prefix)) {
      const file = files.get(db.font);
      if (!file) throw Error();
      activate(db.font, await decode(db.font, await get(file)));
    }
  } catch {
    if (db.font.startsWith(prefix)) db.font = "sans-serif";
    problem = "本地字体读取失败，可重新导入字体。";
  }
}

export function FontPicker() {
  const picker = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(problem);
  const [removing, confirm] = useState(false);
  const selected = files.get(db.font);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    busy = true;
    setLoading(true);
    confirm(false);
    problem = "";
    setError("");
    try {
      await task();
      save();
    } catch (e) {
      const issue =
        e instanceof DOMException && e.name === "QuotaExceededError"
          ? "本机存储空间不足，请清理后再试。"
          : e instanceof Error && e.name === "Error"
            ? e.message
            : "字体无法使用，请检查文件格式和浏览器存储权限。";
      setError(issue);
    } finally {
      busy = false;
      setLoading(false);
    }
  }
  async function importFont(file: File) {
    if (!/\.(ttf|otf|woff2?)$/i.test(file.name))
      throw Error("请选择 TTF、OTF、WOFF 或 WOFF2 字体文件。");
    if (!file.size) throw Error("文件为空，请重新选择。");
    const id = prefix + Date.now().toString(36);
    const data = await file.arrayBuffer();
    const face = await decode(id, data).catch(() => {
      throw Error("字体损坏或浏览器不支持，原字体已保留。");
    });
    const names = new Set(Array.from(files.values(), label));
    let name = file.name;
    for (let i = 2; names.has(name); i++) name = file.name + " (" + i + ")";
    const key = id + ":" + name;
    await set(key, data);
    files.set(id, key);
    activate(id, face);
  }
  return (
    <div className="fontPicker">
      <div className="row">
        <label htmlFor="chatFont">聊天字体</label>
        <span className="spacer" />
        <button
          className="soft"
          disabled={loading}
          onClick={() => picker.current?.click()}
        >
          <Upload size={16} />
          {loading ? "处理中…" : "导入字体"}
        </button>
        <input
          type="file"
          hidden
          ref={picker}
          accept=".ttf,.otf,.woff,.woff2"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void run(() => importFont(f));
          }}
        />
      </div>
      <div className="row">
        <AppSelect
          id="chatFont"
          value={db.font}
          disabled={loading}
          onChange={(e) => {
            const id = e.target.value;
            void run(async () => {
              const key = files.get(id);
              activate(id, key ? await decode(id, await get(key)) : undefined);
            });
          }}
        >
          {Object.entries(builtins).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          {!!files.size && (
            <optgroup label="本地字体">
              {Array.from(files, ([id, k]) => (
                <option key={id} value={id}>
                  {label(k)}
                </option>
              ))}
            </optgroup>
          )}
        </AppSelect>
        {selected && (
          <button
            aria-label="移除字体"
            title="移除字体"
            disabled={loading}
            onClick={() => confirm(true)}
          >
            <Trash2 size={19} />
          </button>
        )}
      </div>
      {removing && selected && (
        <div className="row">
          <span className="grow">移除 {label(selected)}？</span>
          <button onClick={() => confirm(false)}>取消</button>
          <button
            className="soft"
            onClick={() =>
              run(async () => {
                await del(selected);
                files.delete(db.font);
                activate("sans-serif");
              })
            }
          >
            确认移除
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div
        className="fontSample"
        style={{ fontFamily: db.font, fontSize: db.size }}
      >
        今天的海真好看！ Aa 123
      </div>
      <p>
        支持
        TTF、OTF、WOFF、WOFF2，字体仅保存在此浏览器。缺少的汉字会使用系统字体。
      </p>
    </div>
  );
}

// The screenshot renderer creates an isolated SVG document with its own fonts.
export async function screenshotFont() {
  const key = files.get(db.font);
  if (!key) return false;
  const bytes = await get<ArrayBuffer>(key);
  if (!bytes) return false;
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(
      new Blob([bytes], { type: "application/octet-stream" }),
    );
  });
  return {
    cssText: "@font-face{font-family:" + db.font + ';src:url("' + url + '")}',
  };
}
