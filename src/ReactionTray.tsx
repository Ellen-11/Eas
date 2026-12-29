import { KaomojiTray } from "./KaomojiTray";
import { useBackStep } from "./androidBack";
import { useRef, useState } from "react";
import { ChevronLeft, ImagePlus, Trash2 } from "lucide-react";
import { uid } from "./routing";
import { db, photo, save } from "./store";
import type { Reaction } from "./reactions";
import { ReactionArt } from "./Kitten";
import "./reactions.css";

async function importPicture(file: File) {
  if (!/^image\/(gif|png|jpeg|webp)$/.test(file.type))
    throw Error("请选择 PNG、JPG、WebP 或 GIF");
  if (file.type !== "image/gif") return photo(file, 384);
  if (file.size > 2 * 1024 * 1024) throw Error("请选择 2 MB 以内的 GIF");
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const img = new Image();
  img.src = src;
  await img.decode();
  return src;
}

export function ReactionTray({
  insert,
  sendSticker,
}: {
  insert: (text: string) => void;
  sendSticker: (item: Reaction) => void;
}) {
  const [manage, setManage] = useState(false);
  const [description, describe] = useState("");
  const [stickers, showStickers] = useState(false);
  const [selected, select] = useState<Reaction>();
  const [name, rename] = useState("");
  const [enabled, enable] = useState(true);
  const [busy, loading] = useState(false);
  const [error, report] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const library = db.reactions;
  const activeLibrary = stickers ? library : db.kaomoji;
  const items = library.items.filter((r) => !r.removed);
  const adding = !!selected && !items.includes(selected);
  useBackStep(stickers, () => {
    if (selected) edit();
    else if (manage) setManage(false);
    else if (!busy) {
      showStickers(false);
      report("");
    }
  }, "tray");
  function edit(item?: Reaction) {
    select(item);
    rename(item?.name ?? "");
    describe(item?.description ?? "");
    enable(!item?.disabled);
    report("");
  }
  function apply(item: Reaction) {
    const label = name.trim().replace(/\s+/g, " ");
    if (!label) return report("给这张表情起个名字吧");
    if (items.some((r) => r !== item && r.name === label))
      return report("这个名字已经用过了");
    item.name = label;
    item.description = description.trim() || undefined;
    item.disabled = !enabled;
    if (adding) library.items.unshift(item);
    edit();
    void save();
  }
  function remove(item: Reaction) {
    if (!confirm("删除「" + item.name + "」？已发出的表情会保留。")) return;
    if (db.people[0].messages.some((m) => m.reactionId === item.id))
      item.removed = true;
    else library.items = library.items.filter((r) => r !== item);
    edit();
    void save();
  }
  return (
    <div className="reactionTray">
      {selected ? (
        <>
          <div className="reactionNav">
            <button onClick={() => edit()}>
              <ChevronLeft size={16} />
              返回
            </button>
            <strong>{adding ? "添加表情包" : "编辑表情包"}</strong>
            <button onClick={() => apply(selected)}>保存</button>
          </div>
          <div className="reactionEditor">
            <ReactionArt item={selected} />
            <div>
              <input
                aria-label="表情名称"
                placeholder="例如：摸摸头"
                maxLength={16}
                value={name}
                onChange={(e) => {
                  rename(e.target.value);
                  report("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing)
                    apply(selected);
                }}
              />
              <textarea
                aria-label="表情描述"
                placeholder="描述画面和使用场景，例如：小猫摸头，适合安慰对方"
                rows={3}
                maxLength={120}
                value={description}
                onChange={(e) => describe(e.target.value)}
              />
              <small>AI 根据名称和描述挑选，图片保存在本机</small>
              <div className="reactionActions">
                <label>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => enable(e.target.checked)}
                  />
                  允许他用
                </label>
                {!adding && selected.src && (
                  <button
                    aria-label="删除表情包"
                    onClick={() => remove(selected)}
                  >
                    <Trash2 size={16} />
                    删除
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="reactionNav">
            <button
              aria-pressed={!stickers}
              onClick={() => {
                showStickers(false);
                setManage(false);
                report("");
              }}
              disabled={busy}
            >
              颜文字
            </button>
            <button aria-pressed={stickers} onClick={() => showStickers(true)}>
              共享表情包
            </button>
            <button
              role="switch"
              aria-checked={activeLibrary.enabled}
              aria-label={stickers ? "允许他发表情包" : "允许他使用颜文字"}
              className="reactionSwitch"
              onClick={() => {
                activeLibrary.enabled = !activeLibrary.enabled;
                void save();
              }}
            >
              AI 选用
              <i />
            </button>
          </div>
          {stickers ? (
            <>
              <div className="reactionGrid">
                {items.map((item) => (
                  <button
                    key={item.id}
                    disabled={busy}
                    data-off={manage && !!item.disabled}
                    aria-label={
                      (manage ? "编辑表情包 " : "发送表情包 ") + item.name
                    }
                    title={item.description || item.name}
                    onClick={() => (manage ? edit(item) : sendSticker(item))}
                  >
                    <ReactionArt item={item} />
                    <span>
                      {manage && item.disabled
                        ? "仅自己 · " + item.name
                        : item.name}
                    </span>
                  </button>
                ))}
              </div>
              <div className="reactionFoot">
                <small>
                  {manage
                    ? "点图编辑名称和描述"
                    : db.mind.gateway
                      ? "网关模式仅自己可发"
                      : "点图直接发送"}
                </small>
                <button disabled={busy} onClick={() => setManage(!manage)}>
                  {manage ? "完成" : "管理"}
                </button>
                <button disabled={busy} onClick={() => input.current?.click()}>
                  <ImagePlus size={16} />
                  {busy ? "读取中…" : "上传表情包"}
                </button>
                <input
                  ref={input}
                  hidden
                  type="file"
                  aria-label="选择表情包图片"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    report("");
                    loading(true);
                    try {
                      const src = await importPicture(file);
                      edit({
                        id: uid(),
                        name: file.name.replace(/\.[^.]+$/, "").slice(0, 16),
                        src,
                      });
                    } catch (err) {
                      report(
                        err instanceof Error && !(err instanceof DOMException)
                          ? err.message
                          : "图片读取失败，请换一张试试",
                      );
                    } finally {
                      loading(false);
                    }
                  }}
                />
              </div>
            </>
          ) : (
            <KaomojiTray insert={insert} />
          )}
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
