import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, Pencil } from "lucide-react";
import { cardFor, updateCard } from "./cards";
import { clock, db, save } from "./store";
import "./signature.css";

function Published({ at }: { at?: number }) {
  if (at === undefined) return null;
  const date = new Date(at);
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join(".");
  return (
    <time dateTime={date.toISOString()}>
      {day}　{clock(at)}
    </time>
  );
}

export function SignaturePage({
  owner,
  close,
}: {
  owner: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = cardFor(owner);
  const [draft, edit] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const history = card.signatureHistory ?? [];
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  function back() {
    if (busy) return;
    if (draft === null) close();
    else {
      edit(null);
      setError("");
    }
  }

  async function publish() {
    if (busy || draft === null) return;
    setBusy(true);
    setError("");
    updateCard(owner, { signature: draft });
    if (await save()) edit(null);
    else {
      db.cards[owner] = card;
      setError("保存失败，请重试");
    }
    setBusy(false);
  }

  return (
    <dialog
      className="signaturePage"
      ref={dialog}
      aria-labelledby="signatureTitle"
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) back();
      }}
    >
      <div className="signatureBody">
        <header>
          <button
            data-swipe-back
            disabled={busy}
            onClick={back}
            aria-label={draft === null ? "返回" : "取消"}
          >
            {draft === null ? <ChevronLeft size={22} /> : "取消"}
          </button>
          <h3 id="signatureTitle">个性签名</h3>
          {draft !== null && (
            <button
              disabled={busy || draft.trim() === card.signature.trim()}
              onClick={publish}
            >
              保存
            </button>
          )}
        </header>
        <section>
          {draft === null ? (
            <button
              className="signatureCurrent"
              onClick={() => edit(card.signature)}
              aria-label={card.signature ? "修改签名" : "添加个性签名"}
            >
              <span>{card.signature || "添加个性签名"}</span>
              <Pencil size={17} />
            </button>
          ) : (
            <textarea
              autoFocus
              aria-label="个性签名"
              maxLength={80}
              rows={3}
              value={draft}
              disabled={busy}
              onChange={(e) => edit(e.target.value)}
            />
          )}
          {error && <small role="alert">{error}</small>}
          {draft === null && <Published at={card.signatureAt} />}
          <h4>历史签名</h4>
          {history.length ? (
            <ol>
              {history.map(({ text, publishedAt }, i) => (
                <li key={i}>
                  <p>{text}</p>
                  <Published at={publishedAt} />
                </li>
              ))}
            </ol>
          ) : (
            <small>暂无历史签名</small>
          )}
        </section>
      </div>
    </dialog>
  );
}
