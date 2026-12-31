import type { Message } from "./store";

export type Transfer = {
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
  if (!t.request) return transferLabels[t.status];
  if (t.cancelled) return "已撤回";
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
  if (t.request && cancelled && status === "returned") t.cancelled = true;
  t.status = status;
  t.settledAt = Math.max(m.t, Date.now());
  m.text = transferText(t);
  return true;
}

export function demoTransfer(text: string) {
  const request =
    /^(?:请|能不能|可以)?(?:给我转账?|转给我|转我)\s*[¥￥]?(\d+(?:\.\d+)?)\s*(?:元|块钱|块)?(?:吧|吗|呀|嘛)?[？?！!。]*$/.exec(
      text,
    );
  return request && makeTransfer(request[1], "请你喝奶茶 ♡");
}
