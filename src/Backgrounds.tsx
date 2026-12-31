import { useRef, useState } from "react";
import { ImagePlus, PanelLeft, RotateCcw } from "lucide-react";
import { db, photo, save } from "./store";
import { base, isSwing, paperClass, styles, themes } from "./looks";
import "./backgrounds.css";

function chatPaper({ wall, blur, tint } = db.look) {
  return { wall, blur, tint };
}

export function Backgrounds() {
  const [sidebar, select] = useState(false);
  const [chat, setChat] = useState(() => chatPaper());
  const [side, setSide] = useState(db.sidePaper);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const changed =
    side !== db.sidePaper ||
    chat.wall !== db.look.wall ||
    chat.blur !== db.look.blur ||
    chat.tint !== db.look.tint;

  async function choose(file: File) {
    setBusy(true);
    setError("");
    try {
      const image = await photo(file, 1800);
      if (sidebar) setSide({ ...side, image, position: 50 });
      else setChat({ ...chat, wall: image });
    } catch {
      setError("图片加载失败，请换一张重试");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setError("");
    if (sidebar) setSide({ image: "", opacity: 80, position: 50 });
    else {
      const theme = themes.find((t) => t.name === db.look.name);
      if (theme) setChat(chatPaper(theme));
      else
        setChat({ wall: isSwing(db.look) ? base.wall : "", blur: 0, tint: 0 });
    }
  }

  async function commit() {
    const before = { look: db.look, sidePaper: db.sidePaper };
    setBusy(true);
    setError("");
    db.look = { ...db.look, ...chat };
    db.sidePaper = side;
    if (!(await save())) {
      Object.assign(db, before);
      setError("未保存，请检查本机存储空间");
    }
    setBusy(false);
  }

  function slider(
    label: string,
    value: number,
    min: number,
    max: number,
    update: (value: number) => void,
    unit = "%",
  ) {
    return (
      <label className="slider">
        {label}
        <output>
          {value}
          {unit}
        </output>
        <input
          type="range"
          aria-label={label}
          disabled={busy}
          min={min}
          max={max}
          value={value}
          onChange={(e) => update(+e.target.value)}
        />
      </label>
    );
  }

  return (
    <div className="backgroundEditor">
      <div className="backgroundChoices">
        {[false, true].map((isSide) => (
          <button
            key={String(isSide)}
            disabled={busy}
            aria-pressed={isSide === sidebar}
            onClick={() => {
              select(isSide);
              setError("");
            }}
          >
            <span className="backgroundPreview" aria-hidden="true">
              {isSide ? (
                side.image ? (
                  <img
                    className="sidePhoto"
                    src={side.image}
                    alt=""
                    style={{
                      opacity: side.opacity / 100,
                      objectPosition:
                        side.position + "% " + side.position + "%",
                    }}
                  />
                ) : (
                  <PanelLeft size={26} />
                )
              ) : (
                <span
                  className={paperClass(chat.wall)}
                  style={styles({ ...db.look, ...chat })}
                />
              )}
            </span>
            <span>{isSide ? "侧边栏背景" : "聊天背景"}</span>
          </button>
        ))}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        aria-label={sidebar ? "选择侧边栏图片" : "选择聊天图片"}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void choose(file);
        }}
      />
      <div className="backgroundActions">
        <button disabled={busy} onClick={() => picker.current?.click()}>
          <ImagePlus size={17} />
          选择图片
        </button>
        <button disabled={busy || (sidebar && !side.image)} onClick={reset}>
          <RotateCcw size={16} />
          恢复默认
        </button>
      </div>
      {sidebar ? (
        side.image && (
          <>
            {slider("背景浓淡", side.opacity, 10, 100, (opacity) =>
              setSide({ ...side, opacity }),
            )}
            {slider("背景位置", side.position, 0, 100, (position) =>
              setSide({ ...side, position }),
            )}
          </>
        )
      ) : (
        <>
          {slider(
            "背景模糊",
            chat.blur,
            0,
            16,
            (blur) => setChat({ ...chat, blur }),
            "px",
          )}
          {slider("柔光遮罩", chat.tint, 0, 90, (tint) =>
            setChat({ ...chat, tint }),
          )}
        </>
      )}
      {error && <small role="alert">{error}</small>}
      {(changed || busy) && (
        <div className="backgroundActions">
          <button
            disabled={busy}
            onClick={() => {
              setChat(chatPaper());
              setSide(db.sidePaper);
              setError("");
            }}
          >
            取消
          </button>
          <button className="primary" disabled={busy} onClick={commit}>
            保存
          </button>
        </div>
      )}
    </div>
  );
}
