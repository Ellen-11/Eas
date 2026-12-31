import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Music, Music2, X } from "lucide-react";
import { db, photo, type CouplePost } from "./store";
import { onCoupleSubmission } from "./coupleActivity";
import { useSwipeBack } from "./useSwipeBack";
import "./momentComposer.css";

function TrebleClef() {
  return (
    <svg
      aria-hidden="true"
      width="25"
      height="32"
      viewBox="0 0 25 34"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.8 22.2C6.2 19.2 9.6 13 14.8 14.5C21.8 16.5 19.7 25.6 12.3 25.6C5 25.6 2.5 18.5 7.3 13.8C11.7 9.5 19 7.8 14.7 1.7C10 5.5 11.4 11.1 12.4 16.3L14.6 28.3C15.3 32.8 8.4 33.4 8.4 29.4" />
      <circle cx="9" cy="29" r="1.45" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PhotoButton({
  busy,
  attach,
}: {
  busy: boolean;
  attach: (file: File) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label="上传图片"
        title="上传图片"
        disabled={busy}
        onClick={() => picker.current?.click()}
      >
        <Music size={23} aria-hidden="true" />
      </button>
      <input
        ref={picker}
        hidden
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) attach(file);
        }}
      />
    </>
  );
}

export function MomentComposer() {
  const [text, setText] = useState("");
  const [pic, setPic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const dismiss = () => dialog.current?.close();
  const swipeBack = useSwipeBack(dismiss);
  const canPublish = !busy && !!(text.trim() || pic);

  function edit() {
    dialog.current?.showModal();
    field.current?.focus();
  }

  async function attach(file: File) {
    setBusy(true);
    setError("");
    try {
      setPic(await photo(file));
    } catch {
      setError("无法读取图片，请换一张试试");
    } finally {
      setBusy(false);
    }
  }

  function publish() {
    if (!canPublish) return;
    const created: CouplePost = {
      author: -1,
      text: text.trim(),
      t: Math.max(Date.now(), (db.couplePosts[0]?.t ?? 0) + 1),
      img: pic || undefined,
      comments: [],
    };
    db.couplePosts.unshift(created);
    onCoupleSubmission(created);
    dismiss();
    setText("");
    setPic("");
    setError("");
  }

  const publishButton = (
    <button
      type="button"
      className="publishMoment"
      aria-label="发布"
      title="发布"
      disabled={!canPublish}
      onClick={publish}
    >
      <TrebleClef />
    </button>
  );
  const attachments = (
    <>
      <PhotoButton busy={busy} attach={attach} />
      {pic && (
        <button
          type="button"
          className="momentThumb"
          aria-label="移除照片"
          title="移除照片"
          disabled={busy}
          onClick={() => setPic("")}
        >
          <img alt="待发布照片" src={pic} />
          <X size={16} />
        </button>
      )}
      {error && <small role="alert">{error}</small>}
    </>
  );

  return (
    <>
      <div className="momentTools">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="编辑动态"
          title="编辑动态"
          onClick={edit}
        >
          <Music2 size={23} aria-hidden="true" />
        </button>
        {attachments}
        {text.trim() && (
          <button
            type="button"
            className="momentDraft"
            aria-label="继续编辑动态"
            onClick={edit}
          >
            <span>{text.trim()}</span>
          </button>
        )}
        {publishButton}
      </div>
      {createPortal(
        <dialog
          ref={dialog}
          aria-label="写动态"
          className="momentWindow"
          onKeyDown={(e) => {
            if (e.key === "Escape") e.stopPropagation();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) dismiss();
          }}
        >
          <div ref={swipeBack} className="momentSheet">
            <div className="momentTools">
              <button
                type="button"
                aria-label="收起编辑"
                title="收起编辑"
                onClick={dismiss}
              >
                <ChevronDown size={23} />
              </button>
              <strong>写动态</strong>
              {publishButton}
            </div>
            <textarea
              ref={field}
              rows={5}
              aria-label="动态内容"
              enterKeyHint="enter"
              placeholder="写点什么…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="momentTools">{attachments}</div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
