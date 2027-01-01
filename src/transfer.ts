import type { Message } from "./store";

export type Transfer = {
  // Only older saved messages can be standalone collection requests.
  request?: boolean;
  cancelled?: boolean;
  cents: number;
  note: string;
  status: "pending" | "received" | "returned";
  settledAt?: number;
};

export const transferLabels = {
  pending: "待收款",
  received: "已收款",
  returned: "已退回",
};

export function money(cents: number) {
  return Math.floor(cents / 100) + "." + String(cents % 100).padStart(2, "0");
}

export function makeTransfer(
  amount: unknown,
  note: unknown = "",
): Transfer | undefined {
  if (typeof amount !== "string" && typeof amount !== "number") return;
  const match = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(String(amount).trim());
  if (!match || typeof note !== "string") return;
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (!cents) return;
  return {
    cents,
    note: Array.from(note.trim()).slice(0, 30).join(""),
    status: "pending",
  };
}

export function statusLabel(t: Transfer, mine = true) {
  if (t.cancelled) return "已撤回";
  if (!t.request) return transferLabels[t.status];
  if (t.status === "returned") return "已拒绝";
  if (t.status === "received") return mine ? "已收款" : "已付款";
  return mine ? "等待对方付款" : "待付款";
}

export function transferText(t: Transfer) {
  return (
    `[${t.request ? "收款" : "转账"}] ¥${money(t.cents)} · ${statusLabel(t)}` +
    (t.note ? " · " + t.note : "")
  );
}

// Only the original card can change state. Plain text and repeated taps have no effect.
export function settle(m: Message, status: "received" | "returned", cancelled = false) {
  const t = m.transfer;
  if (!t || t.status !== "pending") return false;
  if (cancelled && status === "returned") t.cancelled = true;
  t.status = status;
  t.settledAt = Math.max(m.t, Date.now());
  m.text = transferText(t);
  return true;
}

export type TransferDecision = { message: Message; status: "received" | "returned" };

// Indices are scoped to one model call. Never let a model select a database ID,
// an incoming transfer, or a card that was absent from the filtered context.
export function readDecisions(
  offered: Message[],
  actions: unknown,
  legacyReturn?: Message,
): TransferDecision[] {
  const result: TransferDecision[] = [];
  const choices = actions && typeof actions === "object" && !Array.isArray(actions)
    ? actions as Record<string, unknown> : {};
  offered.forEach((message, index) => {
    if (!message.me || message.transfer?.status !== "pending" || message.transfer.request) return;
    const action = message === legacyReturn ? "return" : choices[index + 1];
    if (action === "receive" || action === "return")
      result.push({ message, status: action === "receive" ? "received" : "returned" });
  });
  return result;
}
