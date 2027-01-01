import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Heart,
  Undo2,
} from "lucide-react";
import { Avatar } from "./avatar";
import { clock, date, db, type Message } from "./store";
import { makeTransfer, money, statusLabel, type Transfer } from "./transfer";
import "./transfer.css";

export function TransferForm({ send }: { send: (value: Transfer) => void }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const value = makeTransfer(amount, note);
  const partner = db.people[0];
  return (
    <form
      className="remitForm"
      onSubmit={(e) => {
        e.preventDefault();
        if (value) send(value);
      }}
    >
      <div className="remitTo">
        <Avatar owner={0} size={44} plain />
        <div>
          <small>转账给</small>
          <strong>{partner.nickname || partner.name || "对方"}</strong>
        </div>
        <Heart size={17} fill="currentColor" />
      </div>
      <label className="remitAmount">
        转账金额
        <span>
          ¥
          <input
            aria-label="转账金额"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            aria-invalid={!!amount && !value}
            onChange={(e) => setAmount(e.target.value.replace(/[，,。]/g, "."))}
          />
        </span>
      </label>
      {amount && !value && (
        <div role="alert">请输入 0.01 至 99999.99 元，最多两位小数</div>
      )}
      <div className="remitPresets">
        {["5.20", "52.00", "520.00", "1314.00"].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value?.cents === makeTransfer(n)?.cents}
            onClick={() => setAmount(n)}
          >
            {n.replace(/\.00$/, "")}
          </button>
        ))}
      </div>
      <label className="remitNote">
        转账备注
        <input
          value={note}
          maxLength={30}
          placeholder="写句悄悄话（选填）"
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button className="primary" disabled={!value}>
        确认转账{value && " ¥" + money(value.cents)}
      </button>
    </form>
  );
}

export function TransferCard({
  value,
  mine,
  show,
}: {
  value: Transfer;
  mine: boolean;
  show?: () => void;
}) {
  const Icon =
    value.status === "pending"
      ? ArrowLeftRight
      : value.status === "received"
        ? Check
        : Undo2;
  return (
    <button
      className="remitCard"
      data-status={value.status}
      onClick={show}
      tabIndex={show ? 0 : -1}
    >
      <span className="remitBody">
        <span className="remitSeal">
          <Icon size={22} />
          <Heart fill="currentColor" size={12} />
        </span>
        <span>
          <strong>¥{money(value.cents)}</strong>
          <span>{value.note || (value.request ? (mine ? "向对方收款" : "向你收款") : mine ? "转给对方" : "转给你")}</span>
        </span>
      </span>
      <span className="remitFoot">
        {value.request ? "收款" : "转账"}
        <span>
          {value.status === "pending" && mine && !value.request
            ? "等待对方收款"
            : statusLabel(value, mine)}
          <ChevronRight size={13} />
        </span>
      </span>
    </button>
  );
}

export function TransferDetail({
  message,
  busy,
  decide,
}: {
  message: Message;
  busy: boolean;
  decide: (status: "received" | "returned") => void;
}) {
  const t = message.transfer!;
  const partner = db.people[0];
  const peer = partner.nickname || partner.name || "对方";
  const [returning, setReturning] = useState(false);
  return (
    <div className="remitDetail">
      <Avatar owner={0} size={48} plain />
      <span>
        {t.request ? "收款对象 · " : message.me ? "转给 " : "来自 "}
        {peer}
      </span>
      <strong>¥{money(t.cents)}</strong>
      {t.note && <span>{t.note}</span>}
      <b>
        {message.me && !t.request && t.status === "pending"
          ? "等待对方收款"
          : statusLabel(t)}
      </b>
      <small>
        发起于 {date(message.t)} {clock(message.t)}
        {t.settledAt &&
          " · " +
            statusLabel(t) +
            " " +
            date(t.settledAt) +
            " " +
            clock(t.settledAt)}
      </small>
      {t.status === "pending" &&
        (!message.me && !t.request ? (
          <div className="remitActions">
            {returning ? (
              <>
                <button className="soft" onClick={() => setReturning(false)}>取消</button>
                <button className="primary" onClick={() => decide("returned")}>确认退回</button>
              </>
            ) : (
              <>
                <button className="soft" onClick={() => setReturning(true)}>拒绝收款</button>
                <button className="primary" onClick={() => decide("received")}>确认收款</button>
              </>
            )}
          </div>
        ) : (
          message.me && !busy && (
            <button className="soft" onClick={() => decide("returned")}>
              {t.request ? "撤回收款" : "撤回转账"}
            </button>
          )
        ))}
    </div>
  );
}
