import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { db, save } from "./store";
import { newLore, readLoreFile } from "./loreImport";
import type { Lore } from "./mind";

export function LoreUpload() {
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(files: File[]) {
    if (!files.length || busy) return;
    setBusy(true);
    setStatus("正在读取世界书…");
    setErrors([]);
    const incoming: Lore[] = [];
    const issues: string[] = [];
    try {
      for (const file of files) {
        try {
          const { items, skipped } = await readLoreFile(file);
          for (const item of items) incoming.push(item);
          if (skipped)
            issues.push(file.name + " 中有 " + skipped + " 条无效，已跳过");
        } catch (error) {
          issues.push(
            file.name +
              " · " +
              (error instanceof Error ? error.message : "读取失败"),
          );
        }
      }
      const added = newLore(db.mind.lore, incoming);
      const duplicates = incoming.length - added.length;
      if (added.length) {
        db.mind.lore = added.concat(db.mind.lore);
        if (!(await save())) {
          setStatus("条目已读入，但本机保存失败。请检查存储空间或页面提示。");
          return;
        }
      }
      setStatus(
        [
          added.length ? "已导入 " + added.length + " 条" : "",
          duplicates ? "已跳过 " + duplicates + " 条重复内容" : "",
        ]
          .filter(Boolean)
          .join("，"),
      );
    } finally {
      setErrors(issues);
      setBusy(false);
    }
  }

  return (
    <div className="loreUpload">
      <input
        ref={picker}
        type="file"
        hidden
        multiple
        aria-label="选择世界书文件"
        accept=".json,.txt,.md,application/json,text/plain,text/markdown"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void upload(files);
        }}
      />
      <div className="mindActions">
        <strong>共 {db.mind.lore.length} 条设定</strong>
        <button
          type="button"
          className="soft"
          disabled={busy}
          onClick={() => picker.current?.click()}
        >
          <Upload size={16} />
          上传文件
        </button>
      </div>
      <small>
        可多选。酒馆 JSON 按条目导入，TXT 和 MD
        每个文件作为一条常驻设定。匹配的设定会随聊天发给模型。
      </small>
      {status && <p role="status">{status}</p>}
      {!!errors.length && <p role="alert">{errors.join("\n")}</p>}
    </div>
  );
}
