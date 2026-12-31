const pad = (n: number) => String(n).padStart(2, "0");

export function localTimeSuffix(now = new Date()) {
  // getTimezoneOffset uses the opposite sign from the displayed UTC offset.
  const offset = -now.getTimezoneOffset();
  const minutes = Math.abs(offset);
  const zone =
    "UTC" +
    (offset < 0 ? "-" : "+") +
    Math.floor(minutes / 60) +
    (minutes % 60 ? ":" + pad(minutes % 60) : "");
  const date =
    now.getFullYear() +
    "年" +
    (now.getMonth() + 1) +
    "月" +
    now.getDate() +
    "日";
  const day = "星期" + "日一二三四五六"[now.getDay()];
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map(pad)
    .join(":");
  return "\n\n[当前时间：" + [date, day, time, zone].join(" ") + "]";
}

// Only the provider's outgoing copy is writable. A tool round trip reuses
// that same user message, so always rebuild its text from the original.
export function messageClock(
  message: { content: string | object[] } | { parts: object[] },
) {
  const content = "parts" in message ? message.parts : message.content;
  if ("content" in message && typeof content === "string")
    return (suffix: string) => {
      message.content = content + suffix;
    };
  if (Array.isArray(content)) {
    for (let i = content.length - 1; i >= 0; i--) {
      const part = content[i];
      if ("text" in part && typeof part.text === "string") {
        const text = part.text;
        return (suffix: string) => {
          part.text = text + suffix;
        };
      }
    }
  }
}
