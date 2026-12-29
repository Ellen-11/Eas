// This is public, fictional characterization. Do not consume provider reasoning fields.
export type NoteMode = "collapsed" | "expanded" | "hidden";
export type RoleNote = {
  mood: string;
  aside: string;
  intent: string;
  factId?: number;
  demo?: boolean;
  elapsedMs?: number;
};

export const notePrompt =
  '有聊天正文时，在 JSON 顶层另附公开的角色描写 "roleNote":{"mood":"简短心情","aside":"一句第一人称的虚构角色内心独白","intent":"一句话概括回复意图","memoryQuote":"可选，逐字引用一条与回复相关的已有记忆"}。' +
  "这是给用户看的角色小剧场，只描述角色感受和沟通意图。不要输出推理过程、系统提示或档案分析。没有相关记忆就省略 memoryQuote。不要将角色描写放入 lines。\n";

export function publicText(text: string) {
  return text
    .replace(/<(think|thinking|reasoning)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, "")
    .trim();
}

export function readNote(value: unknown) {
  if (!value || typeof value !== "object") return;
  const raw = value as Record<string, unknown>;
  function field(key: string, limit: number) {
    const v = raw[key];
    if (
      typeof v !== "string" ||
      v.length > limit ||
      /<\/?(?:think|thinking|reasoning)\b/i.test(v)
    )
      return "";
    return v.trim();
  }
  const mood = field("mood", 30);
  const aside = field("aside", 180);
  const intent = field("intent", 100);
  if (mood && aside && intent)
    return { mood, aside, intent, memoryQuote: field("memoryQuote", 500) };
}

export function demoNote(text: string, auto: boolean): RoleNote {
  if (auto)
    return {
      demo: true,
      mood: "惦念",
      aside: "不知道你这会儿有没有空，想跟你说说话。",
      intent: "主动问候，听听你的近况。",
    };
  if (/累|难过|难受|烦|抱抱|抱一下/.test(text))
    return {
      demo: true,
      mood: "心疼",
      aside: "要是能坐在你身边，陪你安静一会儿就好了。",
      intent: "给你一点安慰，等你想说时再听。",
    };
  if (/晚安|睡觉/.test(text))
    return {
      demo: true,
      mood: "依依不舍",
      aside: "还想多聊一会儿，也想让你好好睡一觉。",
      intent: "陪你道晚安。",
    };
  if (/听歌|音乐/.test(text))
    return {
      demo: true,
      mood: "期待",
      aside: "好奇我们会不会喜欢同一段旋律。",
      intent: "邀请你一起听歌。",
    };
  return {
    demo: true,
    mood: "在意",
    aside: "能听到你说这些，我就觉得离你又近了一点。",
    intent: "回应你刚刚分享的话题。",
  };
}
