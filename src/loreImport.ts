import type { Lore } from "./mind";

type Row = Record<string, unknown>;

function object(value: unknown): value is Row {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function firstText(...values: unknown[]) {
  for (const v of values)
    if (typeof v === "string" && v.trim()) return v.trim();
  return "";
}

function rowsOf(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (!object(data)) return [];
  const card = object(data.data) ? data.data : data;
  const book = object(card.character_book) ? card.character_book : data;
  const entries = book.entries ?? book.lore;
  if (Array.isArray(entries)) return entries;
  if (object(entries)) return Object.values(entries);
  if (data.text || data.content) return [data];
  return [];
}

function entry(row: unknown, fallback: string): Lore | undefined {
  if (!object(row)) return;
  const text = firstText(row.content, row.text);
  if (!text) return;
  const raw = row.keys ?? row.key ?? row.keywords ?? "";
  if (typeof raw !== "string" && !Array.isArray(raw)) return;
  if (Array.isArray(raw) && raw.some((key) => typeof key !== "string")) return;
  const keys = (Array.isArray(raw) ? raw : raw.split(/[,，、]/))
    .map((key) => key.trim())
    .filter(Boolean);
  const constant = row.constant === true || row.constant === 1;
  return {
    title: firstText(row.title, row.comment, row.name, keys[0], fallback),
    text,
    keys: constant ? "" : keys.join("，"),
    enabled:
      row.enabled !== false &&
      row.enabled !== 0 &&
      row.disable !== true &&
      row.disable !== 1 &&
      row.disabled !== true,
    auto: false,
    imported: true,
    ...(row.type === "character" || row.type === "lore"
      ? { type: row.type }
      : {}),
    ...(row.requires_mode === "app" || row.requires_mode === "molly"
      ? { requires_mode: row.requires_mode }
      : {}),
  };
}

async function read(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let encoding = "utf-8";
  if (bytes[0] === 255 && bytes[1] === 254) encoding = "utf-16le";
  if (bytes[0] === 254 && bytes[1] === 255) encoding = "utf-16be";
  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("gb18030", { fatal: true }).decode(bytes);
  }
  if (text.includes("\0")) throw Error();
  return text.trim();
}

export async function readLoreFile(file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const title = file.name.replace(/\.[^.]+$/, "").trim() || "未命名世界书";
  if (ext !== "json" && ext !== "txt" && ext !== "md")
    throw Error("请选择 JSON、TXT 或 MD 文件");
  const text = await read(file).catch(() => {
    throw Error("读取失败，请检查文件或另存为 UTF-8 编码");
  });
  if (!text) throw Error("文件为空");
  let rows: unknown[];
  if (ext === "json") {
    try {
      rows = rowsOf(JSON.parse(text));
    } catch {
      throw Error("JSON 格式有误，请检查文件");
    }
  } else {
    rows = [{ title, text }];
  }
  const items: Lore[] = [];
  rows.forEach((row, i) => {
    const item = entry(row, rows.length > 1 ? title + " · " + (i + 1) : title);
    if (item) items.push(item);
  });
  if (!items.length) throw Error("未找到含有正文的世界书条目");
  return { items, skipped: rows.length - items.length };
}

// Never replace an existing entry, including its local enabled/disabled choice.
export function newLore(existing: Lore[], incoming: Lore[]) {
  const id = (x: Lore) =>
    JSON.stringify([
      x.title.trim(),
      x.keys.trim(),
      x.text.trim(),
      x.type || "worldbook",
      x.requires_mode || "",
    ]);
  const seen = new Set(existing.map(id));
  return incoming.filter((item) => {
    const key = id(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
