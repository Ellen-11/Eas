import type { Message, Person } from "./store";

export const layers = {
  core: "核心记忆",
  long_term: "长期记忆",
  current: "近期状态",
  memo: "碎片记忆",
};
export type Layer = keyof typeof layers;
export type Fact = {
  t: number;
  text: string;
  shared: boolean;
  layer: Layer;
  source?: number;
  importance: number;
  emotion: number;
  expires: string;
  status: "有效" | "已修订" | "已遗忘" | "待核实" | "已淡忘";
  topic?: string;
  hits: number;
  last?: number;
  origin: string;
  replacedBy?: number;
};
export type Role = "ai" | "user";
export type Profile = {
  name: string;
  bio: string;
  sections: { title: string; text: string }[];
};
export type Lore = {
  title: string;
  text: string;
  keys: string;
  enabled: boolean;
  auto: boolean;
  imported?: boolean;
  source?: number;
};
export type Insight = {
  text: string;
  source: number;
  confidence: number;
  state: "待确认" | "认可" | "否认";
  category: string;
};
export type Thread = {
  text: string;
  source: number;
  kind: "线索" | "期盼";
  state: "惦记中" | "已解决" | "已实现" | "落空";
  result: string;
  due: string;
  end?: number;
};
export const kinds = [
  "日记",
  "周记",
  "月记",
  "年记",
  "秘密日记",
  "梦境",
] as const;
export type Kind = (typeof kinds)[number];
export type Entry = {
  period: string;
  kind: Kind;
  text: string;
  t: number;
  refs: number[];
  method: string;
};
export type Digest = {
  start: number;
  end: number;
  text: string;
  refs: number[];
};
export type Snapshot = { t: number; role: Role; profile: Profile };
export type Growth = {
  period: string;
  kind: Kind;
  ai: string;
  user: string;
  refs: number[];
};
export const day = 86400000;
export const ymd = (t = Date.now()) => {
  const d = new Date(t);
  return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const dateLabel = (t: number) =>
  new Date(t).toLocaleString("zh-CN", { hour12: false });
export function emptyMind() {
  return {
    sections: {
      ai: [] as Profile["sections"],
      user: [] as Profile["sections"],
    },
    versions: [] as Snapshot[],
    address: "",
    style: "",
    forbidden: "",
    molly: false,
    voice: "",
    corrections: [] as { t: number; text: string }[],
    lore: [] as Lore[],
    autoLore: true,
    autoLearn: true,
    audit: [] as { t: number; id: number; action: string; reason: string }[],
    insights: [] as Insight[],
    threads: [] as Thread[],
    mood: { v: 0, a: 0, label: "平静", thought: "", t: 0 },
    depth: "日常闲聊",
    life: [
      "休息",
      "起床和早餐",
      "学习或工作",
      "午休",
      "处理自己的事",
      "散步和晚餐",
      "放松聊天",
    ],
    entries: [] as Entry[],
    growth: [] as Growth[],
    summaries: [] as Digest[],
    through: 0,
    autoJournal: true,
    lastDay: "",
    gateway: false,
    quiet: false,
    hidden: [] as number[],
  };
}
export type Mind = ReturnType<typeof emptyMind>;
export type Book = {
  mind: Mind;
  people: Person[];
  persona: string;
  me: { name: string };
};
export function profile(d: Book, role: Role): Profile {
  const p = d.people[0];
  return {
    name: role === "ai" ? p.name : d.me.name,
    bio: role === "ai" ? p.bio : d.persona,
    sections: d.mind.sections[role],
  };
}
export function setProfile(d: Book, role: Role, next: Profile) {
  const b = d.mind,
    old = profile(d, role);
  if (!next.name.trim() || JSON.stringify(old) === JSON.stringify(next)) return;
  b.versions = [
    { role, t: Date.now(), profile: structuredClone(old) },
    ...b.versions.filter((v) => v.role === role).slice(0, 19),
    ...b.versions.filter((v) => v.role !== role),
  ];
  if (role === "ai") {
    d.people[0].name = next.name;
    d.people[0].bio = next.bio;
  } else {
    d.me.name = next.name;
    d.persona = next.bio;
  }
  b.sections[role] = structuredClone(next.sections);
}
export function record(b: Mind, id: number, action: string, reason: string) {
  b.audit.unshift({ id, action, reason, t: Date.now() });
  b.audit.length = Math.min(1000, b.audit.length);
}
export function fact(
  text: string,
  layer: Layer = "long_term",
  source?: number,
): Fact {
  return {
    text,
    layer,
    source,
    shared: false,
    t: Date.now(),
    hits: 0,
    importance: { core: 10, long_term: 7, current: 6, memo: 4 }[layer],
    emotion: 4,
    expires: "",
    status: "有效",
    origin: "手动",
  };
}
export function active(n: Fact, now = Date.now()) {
  return n.status === "有效" && (!n.expires || ymd(now) <= n.expires);
}
export function heat(n: Fact, now = Date.now()) {
  if (n.layer === "core") return 100;
  const days = Math.max(0, now - (n.last || n.t)) / day;
  const half =
    {
      current: 7,
      long_term: 90,
      memo: n.emotion >= 6 || n.importance >= 8 ? 7 : 3,
    }[n.layer] * Math.min(4, 1.25 ** n.hits);
  return Math.round(
    Math.min(
      100,
      (30 + 7 * Math.max(n.importance, n.emotion)) * 2 ** (-days / half),
    ),
  );
}
function conceal(d: Book, t: number) {
  const b = d.mind;
  if (!b.hidden.includes(t)) b.hidden.push(t);
  b.corrections = b.corrections.filter((x) => x.t !== t);
  b.insights = b.insights.filter((x) => x.source !== t);
  b.threads = b.threads.filter((x) => x.source !== t && x.end !== t);
  b.lore = b.lore.filter((x) => x.source !== t);
  b.growth = b.growth.filter((x) => !x.refs.includes(t));
  const affected = b.summaries.filter((s) => s.refs.includes(t));
  if (affected.length) {
    const blocked = exclusions(d, Date.now());
    for (const s of affected) {
      const refs = new Set(s.refs);
      s.text = digest(
        d.people[0].messages.filter((m) => refs.has(m.t) && !blocked.has(m.t)),
      );
    }
  }
}
export function retire(
  d: Book,
  n: Fact,
  status: Fact["status"],
  reason: string,
) {
  n.status = status;
  if (n.source !== undefined) {
    conceal(d, n.source);
    for (const other of d.people[0].notes) {
      if (other !== n && other.source === n.source && other.status === "有效") {
        other.status = status;
        record(d.mind, other.t, status, "同一原文的关联记忆");
      }
    }
  }
  for (const m of d.people[0].messages)
    if (
      m.care?.factId === n.t ||
      (!m.me && n.text.length >= 3 && m.text.includes(n.text))
    )
      conceal(d, m.t);
  record(d.mind, n.t, status, reason);
}
export function remember(d: Book, value: Fact, replace?: Fact) {
  const p = d.people[0];
  value.text = value.text.trim();
  if (!value.text) return;
  if (
    !replace &&
    p.notes.some(
      (n) => active(n) && n.text === value.text && n.shared === value.shared,
    )
  )
    return;
  value.t = Math.max(Date.now(), (p.notes.at(-1)?.t || 0) + 1);
  if (replace) {
    if (replace.source !== value.source || replace.text !== value.text)
      retire(d, replace, "已修订", "由新记录替代");
    else {
      replace.status = "已修订";
      record(d.mind, replace.t, "已修订", "手动修订");
    }
    replace.replacedBy = value.t;
  }
  if (value.origin === "本人修订" || value.origin === "手动")
    value.topic = topic(value.text);
  p.notes.push(value);
  record(
    d.mind,
    value.t,
    value.shared ? "收藏共同回忆" : "写入" + layers[value.layer],
    value.origin,
  );
  return value;
}
export function forgetSource(d: Book, m: Message) {
  conceal(d, m.t);
  const p = d.people[0];
  for (const n of p.notes.filter((x) => x.source === m.t))
    record(d.mind, n.t, "删除", "关联原文已删除");
  p.notes = p.notes.filter((x) => x.source !== m.t);
  d.mind.entries = d.mind.entries.filter((x) => !x.refs.includes(m.t));
  p.messages = p.messages.filter((x) => x.t !== m.t);
  // Keep a single shared card when only the first bubble of a reply is deleted.
  if (m.roleNote) {
    const [next, ...rest] = p.messages.filter((item) => item.noteOf === m.t);
    if (next) {
      next.roleNote = m.roleNote;
      delete next.noteOf;
      for (const item of rest) item.noteOf = next.t;
    }
  }
  for (const item of p.messages) {
    if (item.care?.source === m.t) {
      conceal(d, item.t);
      delete item.care;
    }
  }
  for (const entry of d.mind.audit) {
    if (entry.id === m.t && entry.action.includes("世界书"))
      entry.reason = "原文已删除";
  }
  record(d.mind, m.t, "删除原文", "移除关联的本地摘录与记忆");
}
export function emotion(b: Mind, now = Date.now()) {
  const f = Math.min(1, 2 ** (-(now - b.mood.t) / (6 * 3600000)));
  return {
    ...b.mood,
    label: f < 0.1 ? "平静" : b.mood.label,
    thought: f < 0.1 ? "" : b.mood.thought,
    v: Math.round(f * b.mood.v),
    a: Math.round(f * b.mood.a),
  };
}
export function life(b: Mind, now = new Date()) {
  return b.life[
    [6, 9, 12, 14, 18, 21, 24].findIndex((h) => now.getHours() < h)
  ];
}
export function calendar(p: Person, now = Date.now()) {
  const date = ymd(now),
    md = date.slice(5);
  const holidays: Record<string, string> = {
    "01-01": "元旦",
    "02-14": "情人节",
    "05-01": "劳动节",
    "05-20": "520",
    "06-01": "儿童节",
    "10-01": "国庆节",
    "12-24": "平安夜",
    "12-25": "圣诞节",
  };
  const days = p.anniversary
    ? Math.floor((Date.parse(date) - Date.parse(p.anniversary)) / day) + 1
    : 0;
  return [
    holidays[md],
    days > 0 ? "在一起第 " + days + " 天" : "",
    p.anniversary?.slice(5) === md ? "今天是纪念日" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
const traits = [
  /我(?:最)?(?:不)?喜欢|偏爱|我讨厌|我在意/,
  /我习惯|我每天|我经常|我总是/,
  /我害怕|让我难过|让我开心|我担心|我焦虑/,
  /我是个|我性格|我比较|我不擅长/,
];
export const categories = ["价值与喜好", "行为习惯", "情绪触发", "性格观察"];
function topic(s: string) {
  if (/我(?:的名字是|叫|改名)/.test(s)) return "姓名";
  if (/我的?生日/.test(s)) return "生日";
  if (/我(?:现在)?(?:住在|搬到|搬去)/.test(s)) return "住址";
  if (/(?:以后|请|可以)叫我/.test(s)) return "称呼";
  const preference = s.match(
    /我(?:现在|已经|以前)?(?:最)?(?:不再|不)?喜欢(.+?)(?:了)?[呀啊。！!，,]*$/,
  );
  if (preference)
    return s.includes("最喜欢") ? "最喜欢" : "喜好" + preference[1].trim();
  return "";
}
function addInsight(
  b: Mind,
  text: string,
  source: number,
  category: string,
  confidence: number,
) {
  if (b.insights.some((i) => i.text === text)) return;
  b.insights.unshift({ text, source, category, confidence, state: "待确认" });
}
export function track(
  b: Mind,
  text: string,
  kind: Thread["kind"],
  source: number,
  due = "",
) {
  if (
    !text.trim() ||
    b.threads.some((x) => x.text === text.trim() && x.kind === kind)
  )
    return;
  b.threads.unshift({
    text: text.trim(),
    source,
    kind,
    state: "惦记中",
    result: "",
    due,
  });
}
export function resolve(
  d: Book,
  item: Thread,
  status: Thread["state"],
  result: string,
  source?: number,
) {
  if (!result.trim()) return;
  Object.assign(item, { state: status, result, end: source });
  remember(d, {
    ...fact(result, "long_term", source),
    origin: item.kind + "结果",
    shared: true,
  });
}
function learnFact(
  d: Book,
  s: string,
  m: Message,
  layer: Layer,
  origin: string,
  quote = s,
) {
  const b = d.mind,
    p = d.people[0],
    key = topic(quote);
  const old = key
    ? [...p.notes].reverse().find((n) => n.topic === key && active(n))
    : undefined;
  if (old?.text === s || (old && (old.source ?? old.t) > m.t)) return;
  const contradiction = old && old.text !== s;
  const item = {
    ...fact(s, layer, m.t),
    topic: key,
    origin,
    emotion: /非常|最|特别|害怕|难过|开心/.test(quote) ? 8 : 4,
  };
  if (layer === "current") item.expires = ymd(m.t + 7 * day);
  if (contradiction) {
    if (old.layer === "core")
      record(b, old.t, "核心反证", "新原文涉及" + key + "，保留旧版供核对");
    item.layer = old.layer;
  }
  remember(d, item, old);
}
export function observe(d: Book, m: Message) {
  const b = d.mind,
    s = m.text.trim();
  if (!m.me || m.img || m.song || m.reactionId || m.transfer || !s) return;
  if (/^(切换莫利|莫利模式|用莫利的语气)[。！!]*$/.test(s)) b.molly = true;
  if (/^(切回阿行|退出莫利|退出莫利模式)[。！!]*$/.test(s)) b.molly = false;
  const sadness = /难过|委屈|害怕|好累|生气|哭了|不开心|烦死|焦虑/.test(s);
  const joy = !sadness && /开心|好耶|喜欢你|爱你|想你|成功了|太棒了/.test(s);
  b.depth = sadness
    ? "需要陪伴"
    : /分析|怎么办|建议|为什么|怎么做/.test(s)
      ? "一起分析"
      : s.length > 55
        ? "深入交流"
        : /哈哈|笑死|逗你/.test(s)
          ? "轻松玩笑"
          : "日常闲聊";
  if (joy || sadness)
    b.mood = {
      label: joy ? "雀跃" : "牵挂",
      v: joy ? 75 : -35,
      a: joy ? 58 : 26,
      thought: joy ? "想和你分享这份开心。" : "想先听你说完。",
      t: m.t,
    };
  if (/^(?:请)?(?:忘掉|忘记|别再记着)/.test(s)) {
    const term = s
      .replace(/^(?:请)?(?:忘掉|忘记|别再记着)/, "")
      .replace(/[吧。！!]+$/, "")
      .trim();
    const hits = d.people[0].notes.filter(
      (n) => active(n) && term.length >= 2 && n.text.includes(term),
    );
    const unique =
      hits.length === 1 ||
      (hits.length > 1 &&
        hits[0].source !== undefined &&
        hits.every((n) => n.source === hits[0].source));
    if (unique) retire(d, hits[0], "已遗忘", "本人提出遗忘");
    b.hidden.push(m.t);
    m.notice = unique
      ? "这条本机记忆已归档，聊天原文仍保留。"
      : hits.length > 1
        ? "匹配到多条记忆，请到记忆库选择要遗忘的那一条。"
        : "没有找到唯一匹配的本机记忆，请到记忆库确认。";
    return;
  }
  if (!b.autoLearn || /[?？]$/.test(s)) return;
  const correction =
    /^(?:纠正|更正|其实我|我不是|我现在不|我已经不|我不再|我不喜欢|别再|不要再|以后别|以后叫我|不对)/.test(
      s,
    );
  if (correction) {
    b.corrections.unshift({ text: s, t: m.t });
    b.corrections.length = Math.min(12, b.corrections.length);
    const old = s
      .match(
        /(?:我不是|别再叫我|不要再叫我|我不再喜欢|我现在不喜欢|我已经不喜欢)([^，。！,]+)/,
      )?.[1]
      ?.replace(/了$/, "");
    if (old)
      for (const n of d.people[0].notes.filter(
        (n) => active(n) && n.text.includes(old) && n.text !== s,
      )) {
        if (n.layer === "core")
          record(b, n.t, "核心反证", "本人更正与旧条目冲突");
        retire(d, n, "待核实", "与本轮更正有关，暂停使用");
      }
  }
  const idx = traits.findIndex((r) => r.test(s));
  if (idx >= 0) addInsight(b, s, m.t, categories[idx], 85);
  const wish = /我希望|期待|好想|愿望是|盼着|想和你一起/.test(s);
  if (wish || /明天|下周|等结果|还没|打算|准备去|待会|过几天|计划去/.test(s)) {
    const due = /明天/.test(s)
      ? ymd(m.t + day)
      : /下周/.test(s)
        ? ymd(m.t + 7 * day)
        : "";
    track(b, s, wish ? "期盼" : "线索", m.t, due);
  }
  const result = s.match(
    /^(.{2,24}?)(通过了|成功了|实现了|完成了|结束了|没通过|取消了|失败了)[。！!]*$/,
  );
  if (result) {
    const hits = b.threads.filter(
      (t) =>
        t.state === "惦记中" && t.text.includes(result[1]) && t.source !== m.t,
    );
    if (hits.length === 1)
      resolve(
        d,
        hits[0],
        hits[0].kind === "线索"
          ? "已解决"
          : /没通过|失败|取消/.test(result[2])
            ? "落空"
            : "已实现",
        s,
        m.t,
      );
  }
  const lore = s.match(
    /^(?:世界书|设定|约定|暗号)[：:]\s*(.{1,30}?)(?:[=＝：:]|是)(.+)$/,
  );
  if (lore && b.autoLore) {
    const found = b.lore.find((x) => x.title === lore[1]);
    if (found?.auto) {
      found.text = lore[2];
      found.source = m.t;
    } else if (!found)
      b.lore.push({
        title: lore[1],
        keys: lore[1],
        text: lore[2],
        enabled: true,
        auto: true,
        source: m.t,
      });
    record(
      b,
      m.t,
      found && !found.auto ? "保留手动设定" : "提取世界书",
      lore[1],
    );
  }
  if ((wish || lore) && !correction) return;
  const key = topic(s);
  const layer: Layer | undefined = /我叫|我的名字是|生日|过敏|血型/.test(s)
    ? "core"
    : key || idx >= 0 || correction || /记住|记一下|约好了|我讨厌/.test(s)
      ? "long_term"
      : /我最近|我正在|我这几天|今天我|刚刚我|我这周/.test(s)
        ? "current"
        : /今天吃|刚看完|我刚|刚买了|小事[:：]/.test(s)
          ? "memo"
          : undefined;
  if (layer) learnFact(d, s, m, layer, "原文提取");
}

// Models can suggest an interpretation; only verifiable user quotes become facts.
export function consider(d: Book, m: Message, proposal: unknown) {
  const b = d.mind;
  if (m.parts) {
    const quote = typeof proposal === "string" ? proposal : (proposal as { quote?: unknown })?.quote;
    if (typeof quote === "string" && quote.trim())
      m = turnRecords(d, m).find((part) => part.text.includes(quote.trim())) ?? m;
  }
  if (
    !b.autoLearn ||
    !m.me ||
    m.img ||
    m.song ||
    m.reactionId ||
    m.transfer ||
    m.notice ||
    /[?？]$/.test(m.text.trim()) ||
    !proposal ||
    !visible(d, m) ||
    /^(请)?(忘掉|忘记|别再记着)/.test(m.text)
  )
    return;
  if (typeof proposal === "string") {
    const text = proposal.trim().slice(0, 300);
    if (text && !d.people[0].notes.some((n) => n.text === text)) {
      if (m.text.includes(text)) {
        if (!d.people[0].notes.some((n) => n.source === m.t))
          learnFact(d, text, m, "long_term", "原话核验");
      } else addInsight(b, text, m.t, "模型推测", 40);
    }
    return;
  }
  if (typeof proposal !== "object") return;
  const o = proposal as Record<string, unknown>;
  if (
    typeof o.quote !== "string" ||
    !o.quote.trim() ||
    !m.text.includes(o.quote)
  )
    return;
  const q = o.quote.trim();
  if (q.length > 500) return;
  if (o.type === "线索" || o.type === "期盼") {
    track(b, q, o.type, m.t);
    return;
  }
  if (
    o.type === "世界书" &&
    b.autoLore &&
    typeof o.term === "string" &&
    o.term.trim() &&
    q.includes(o.term)
  ) {
    if (!b.lore.some((x) => x.title === o.term))
      b.lore.push({
        title: o.term,
        keys: o.term,
        enabled: true,
        text: q,
        auto: true,
        source: m.t,
      });
    return;
  }
  if (o.type === "判断" && typeof o.text === "string")
    addInsight(b, o.text.slice(0, 300), m.t, "模型推测", 45);
  else if (
    o.type === undefined &&
    typeof o.layer === "string" &&
    Object.hasOwn(layers, o.layer) &&
    !d.people[0].notes.some((x) => x.source === m.t)
  ) {
    learnFact(d, q, m, o.layer as Layer, "模型提取 · 原话核验");
  }
}
function excerpt(s: string, limit = 68) {
  return s.length > limit ? s.slice(0, limit) + "…" : s;
}
function highlights(rows: Message[], limit = 4) {
  if (rows.length <= limit) return rows;
  const score = (m: Message) =>
    Number(!!m.me) * 2 +
    Number(
      /约|记住|喜欢|生日|计划|希望|决定|我们|重要|成功|难过/.test(m.text),
    ) *
      4 +
    Math.min(1, m.text.length / 60);
  return Array.from({ length: limit }, (_, i) => {
    const part = rows.slice(
      Math.floor((rows.length * i) / limit),
      Math.floor((rows.length * (i + 1)) / limit),
    );
    return part.sort((a, b) => score(b) - score(a))[0];
  });
}
function digest(rows: Message[]) {
  return highlights(rows, 6)
    .map((m) => (m.me ? "我" : "他") + "说「" + excerpt(m.text) + "」")
    .join(" · ");
}
export function period(kind: Kind, t: number) {
  const s = ymd(t);
  if (kind === "周记") {
    const d = new Date(t);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return ymd(d.getTime()) + " 起";
  }
  return s.slice(0, kind === "月记" ? 7 : kind === "年记" ? 4 : 10);
}
// Retired sources must stay out of every derived part of a prompt, including old digests.
function exclusions(d: Book, now: number) {
  const blocked = new Set(d.mind.hidden),
    inactive = new Set<number>();
  const p = d.people[0];
  for (const n of p.notes)
    if (!active(n, now) && n.status !== "已修订") {
      if (n.source) blocked.add(n.source);
      inactive.add(n.t);
    }
  // A retired bubble excludes answers derived from that turn, but leaves its siblings usable.
  const retiredTurns = new Set<number>();
  for (const m of p.messages) {
    if (Array.isArray(m.parts) && m.parts.some((t) => blocked.has(t))) retiredTurns.add(m.t);
    if (
      (m.replyTo !== undefined && (blocked.has(m.replyTo) || retiredTurns.has(m.replyTo))) ||
      (m.care?.source !== undefined && blocked.has(m.care.source)) ||
      (m.care?.factId !== undefined && inactive.has(m.care.factId))
    )
      blocked.add(m.t);
  }
  return blocked;
}
export function visible(d: Book, m: Message) {
  return (
    d.people[0].messages.includes(m) && !exclusions(d, Date.now()).has(m.t)
  );
}
export function usableRecords(d: Book, refs: number[]) {
  const blocked = exclusions(d, Date.now());
  const selected = new Set(refs);
  return d.people[0].messages.filter(
    (m) => selected.has(m.t) && !blocked.has(m.t),
  );
}
export function turnRecords(d: Book, m: Message) {
  if (!Array.isArray(m.parts)) return [m];
  return usableRecords(d, m.parts).filter((part) => part.me && part.t <= m.t);
}
function portrait(rows: Message[], mine: boolean) {
  const part = rows.filter(
    (m) => !!m.me === mine && !m.img && !m.song && !m.reactionId,
  );
  if (!part.length) return "";
  const tags = [
    [/喜欢|爱吃|爱听/, "喜好"],
    [/期待|想去|打算|计划/, "未来计划"],
    [/谢谢|想你|陪你|爱你/, "亲近与陪伴"],
    [/坚持|每天|习惯/, "习惯"],
    [/害怕|压力|难过/, "压力与担忧"],
  ] as const;
  const topics = tags
    .filter(([re]) => part.some((m) => re.test(m.text)))
    .map(([, name]) => name);
  const questions = part.filter((m) => /[?？]/.test(m.text)).length;
  return (
    (topics.length ? "谈到" + topics.join("、") + "。" : "") +
    (questions > part.length / 3
      ? "常主动提问。"
      : part.every((m) => m.text.length < 26)
        ? "多用短句。"
        : "有较长的分享。") +
    " 原话摘录：" +
    highlights(part, 2)
      .map((m) => "「" + excerpt(m.text, 48) + "」")
      .join("、")
  );
}
export function compose(
  d: Book,
  kind: Kind,
  now = Date.now(),
  provided?: Message[],
  blocked = exclusions(d, Date.now()),
) {
  const b = d.mind,
    p = d.people[0],
    key = period(kind, now);
  const rows = (
    provided || p.messages.filter((m) => period(kind, m.t) === key)
  ).filter((m) => !blocked.has(m.t));
  if (!rows.length) return;
  const picks = highlights(rows, 4),
    r = picks.find((m) => m.me) || picks[0];
  let text = "";
  if (kind === "梦境") {
    const motif = /海|水|雨/.test(r.text)
      ? "退潮的海边"
      : /猫|狗/.test(r.text)
        ? "一间住着小动物的书店"
        : /歌|音乐/.test(r.text)
          ? "一座唱片做的旋转木马"
          : "一列开往春天的夜车";
    text =
      "我梦见了" +
      motif +
      "。风把一句「" +
      excerpt(r.text, 38) +
      "」吹进我口袋。等我摊开手心，字都变成了星星。";
  } else if (kind === "秘密日记") {
    text =
      "有句话我悄悄留下了。" +
      (r.me ? "你说" : "我说") +
      "「" +
      excerpt(r.text, 90) +
      "」。" +
      (/难过|害怕|担心|累/.test(r.text)
        ? "下次想先问问你，后来好一点了吗？"
        : "也许下次再聊起，我会想知道那一刻你在想什么。");
  } else {
    text =
      (kind === "日记" ? "这一天" : "这段时间") +
      "，我们交换了 " +
      rows.length +
      " 条消息。\n\n" +
      picks
        .map(
          (m) =>
            ymd(m.t).slice(5) +
            "　" +
            (m.me ? d.me.name : p.name) +
            "说「" +
            excerpt(m.text, 110) +
            "」",
        )
        .join("\n");
    const refs = new Set(rows.map((m) => m.t));
    const stories = p.notes.filter(
      (n) => active(n) && n.shared && refs.has(n.source || n.t),
    );
    if (stories.length)
      text += "\n\n一起收藏了 " + stories.length + " 段回忆。";
  }
  return {
    period: key,
    kind,
    text,
    t: now,
    refs: picks.map((m) => m.t),
    method: "本机整理",
  } as Entry;
}
export function writeEntry(b: Mind, e: Entry) {
  b.entries = [
    e,
    ...b.entries.filter((a) => a.kind !== e.kind || a.period !== e.period),
  ].sort((a, b) => b.t - a.t);
}
export function grow(d: Book, now = Date.now(), completed = false) {
  const b = d.mind,
    blocked = exclusions(d, now);
  for (const kind of ["周记", "月记", "年记"] as Kind[]) {
    const groups = new Map<string, Message[]>();
    for (const m of d.people[0].messages) {
      const k = period(kind, m.t);
      if (
        (completed && k === period(kind, now)) ||
        (!completed && k !== period(kind, now)) ||
        blocked.has(m.t) ||
        m.t > now
      )
        continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(m);
    }
    for (const [key, rows] of groups) {
      const i = b.growth.findIndex((g) => g.kind === kind && g.period === key);
      if (completed && i >= 0 && b.growth[i].refs.at(-1) === rows.at(-1)?.t)
        continue;
      const g = {
        kind,
        period: key,
        ai: portrait(rows, false),
        user: portrait(rows, true),
        refs: rows.map((m) => m.t),
      };
      if (i < 0) b.growth.push(g);
      else b.growth[i] = g;
    }
  }
}
export function maintain(d: Book, now = Date.now(), force = false) {
  const b = d.mind,
    p = d.people[0];
  const pending = p.messages.filter((m) => m.t > b.through && m.t <= now);
  const excluded = exclusions(d, now);
  while (pending.length >= 100) {
    const rows = pending.splice(0, 100);
    b.through = rows[99].t;
    b.summaries.unshift({
      start: rows[0].t,
      end: b.through,
      text: digest(rows.filter((m) => !excluded.has(m.t))),
      refs: rows.map((m) => m.t),
    });
    record(b, b.through, "生成摘要", "满 100 条，保留原文");
  }
  if (b.lastDay === ymd(now) && !force) return;
  b.lastDay = ymd(now);
  for (const n of p.notes) {
    if (
      n.status === "有效" &&
      n.layer === "memo" &&
      !n.shared &&
      heat(n, now) < 5
    )
      retire(d, n, "已淡忘", "热度低于 5");
  }
  if (b.autoLearn && p.notes.some((n) => n.layer === "core" && active(n, now)))
    auditCore(d, now);
  grow(d, now, true);
  const blocked = exclusions(d, now);
  if (b.autoJournal)
    for (const kind of kinds) {
      const completed = new Map<string, Message[]>();
      for (const m of p.messages) {
        const key = period(kind, m.t);
        if (key === period(kind, now) || m.t > now) continue;
        if (!completed.has(key)) completed.set(key, []);
        completed.get(key)!.push(m);
      }
      for (const [k, rows] of completed) {
        const old = b.entries.find((e) => e.kind === kind && e.period === k);
        if (old && (old.method !== "本机整理" || old.t >= rows.at(-1)!.t))
          continue;
        const e = compose(d, kind, rows.at(-1)!.t, rows, blocked);
        if (e) {
          if (old) b.entries[b.entries.indexOf(old)] = e;
          else b.entries.push(e);
        }
      }
    }
  b.entries.sort((a, b) => b.t - a.t);
  const periods = new Set<string>();
  b.entries = b.entries.filter((e) => {
    const key = e.kind + e.period;
    if (e.method !== "本机整理") return true;
    if (periods.has(key)) return false;
    periods.add(key);
    return true;
  });
}
export function auditCore(d: Book, now = Date.now()) {
  const b = d.mind,
    p = d.people[0],
    blocked = exclusions(d, now);
  let count = 0;
  for (const n of p.notes.filter((n) => active(n, now) && n.layer === "core")) {
    const k = n.topic || topic(n.text);
    const later = p.messages.find(
      (m) =>
        m.t > (n.origin === "本人修订" ? n.t : n.source || n.t) &&
        m.t <= now &&
        m.me &&
        !blocked.has(m.t) &&
        !/[?？]$/.test(m.text) &&
        m.text !== n.text &&
        ((k && topic(m.text) === k) ||
          (/不是|不再|改了|更正/.test(m.text) &&
            n.text.match(/[\p{L}\d]{2,}/gu)?.some((w) => m.text.includes(w)))),
    );
    if (later) {
      retire(d, n, "待核实", "存在新说法，见 " + dateLabel(later.t));
      count++;
    }
  }
  record(b, Date.now(), "核心反证审计", count + " 条需要核实");
  return count;
}
export function relevance(text: string, query: string) {
  const q = query
      .slice(0, 256)
      .toLowerCase()
      .replace(/[\s，。？！、,.?!]/g, ""),
    s = text.toLowerCase();
  if (!q) return 0;
  if (s.includes(q)) return 30;
  let hit = 0;
  for (let i = 1; i < q.length; i++)
    if (s.includes(q.slice(i - 1, i + 1)) && ++hit === 7) return 20;
  return Math.min(20, hit * 3);
}
export function recall(
  d: Book,
  query: string,
  now = Date.now(),
  blocked = exclusions(d, now),
) {
  return d.people[0].notes
    .filter(
      (n) =>
        active(n, now) &&
        (n.source === undefined ||
          !blocked.has(n.source) ||
          n.origin === "本人修订"),
    )
    .map((n) => ({
      n,
      score: relevance(n.text, query) + n.importance + heat(n, now) / 15,
    }))
    .sort((a, b) => b.score - a.score || b.n.t - a.n.t)
    .slice(0, 36)
    .map((x) => x.n);
}
export function care(d: Book, now = Date.now()) {
  const b = d.mind,
    p = d.people[0],
    cal = calendar(p, now);
  const blocked = exclusions(d, now);
  const previous = new Set(
    p.messages
      .filter((m) => m.care && now - m.t < day)
      .slice(-4)
      .map((m) => m.care!.label),
  );
  const t = b.threads
    .filter(
      (x) =>
        x.state === "惦记中" &&
        !blocked.has(x.source) &&
        (!x.due || x.due <= ymd(now)),
    )
    .sort(
      (a, c) =>
        Number(previous.has(a.kind + " · " + a.text)) -
          Number(previous.has(c.kind + " · " + c.text)) ||
        Number(!!c.due) - Number(!!a.due),
    )[0];
  const choices = recall(d, "", now, blocked).filter(
    (x) => !previous.has("回忆 · " + x.text),
  );
  const n = choices.find((x) => x.shared) || choices[0];
  if (cal.includes("今天是纪念日") && !previous.has(cal))
    return {
      label: cal,
      text: "今天是我们的纪念日，还记得第一次聊天的那天吗？",
    };
  if (cal && !cal.startsWith("在一起") && !previous.has(cal))
    return {
      label: cal,
      text: cal.split(" · ")[0] + "快乐！今天打算怎么过呀？",
    };
  if (t && !previous.has(t.kind + " · " + t.text))
    return {
      label: t.kind + " · " + t.text,
      source: t.source,
      text: "之前你提到「" + excerpt(t.text, 44) + "」，后来怎么样了？",
    };
  if (n)
    return {
      label: "回忆 · " + n.text,
      factId: n.t,
      source: n.source,
      text: "我刚才又想起了「" + excerpt(n.text, 46) + "」",
    };
  return { label: life(b), text: "今天过得怎么样？" };
}
export function contextFor(
  d: Book,
  query: string,
  auto = false,
  now = Date.now(),
) {
  const b = d.mind,
    p = d.people[0],
    blocked = exclusions(d, now),
    picked = recall(d, query, now, blocked);
  const recent = p.messages.filter((m) => !blocked.has(m.t));
  const reminders = b.threads
    .filter((t) => t.state === "惦记中" && !blocked.has(t.source))
    .slice(0, 8);
  const last = recent.filter((m) => m.care && now - m.t < 7 * day).at(-1);
  const growth = (["周记", "月记", "年记"] as Kind[])
    .map(
      (kind) =>
        b.growth
          .filter(
            (g) => g.kind === kind && g.refs.every((t) => !blocked.has(t)),
          )
          .sort((a, c) => c.period.localeCompare(a.period))[0],
    )
    .filter(Boolean);
  const elapsed = Math.max(
    0,
    Math.floor((now - (recent.at(auto ? -1 : -2)?.t || now)) / 60000),
  );
  const lore = b.lore.filter(
    (x) =>
      x.enabled &&
      (!x.source || !blocked.has(x.source)) &&
      (!x.keys.trim() ||
        x.keys
          .split(x.imported ? /[,，、]+/ : /[,，、\s]+/)
          .some((key) => {
            const k = key.trim();
            return k && (query.includes(k) || (k === "莫利" && b.molly));
          })),
  );
  return {
    picked,
    lore,
    recent: recent.slice(-24),
    data: {
      角色: profile(d, "ai"),
      用户: profile(d, "user"),
      称呼: b.address,
      表达习惯: b.style,
      禁止话术: b.forbidden,
      说话模式: b.molly
        ? "莫利 · " + (b.voice || "保持身份与事实，按莫利世界书调整语气")
        : "原本语气",
      当前纠正: b.corrections
        .filter((x) => !blocked.has(x.t))
        .slice(0, 6)
        .map((c) => c.text),
      世界书: lore.map((x) => [x.title, x.text]),
      当地时间: dateLabel(now),
      距离上次交流分钟: elapsed,
      生活: life(b),
      纪念: calendar(p, now),
      情绪: emotion(b, now),
      交流倾向: b.depth,
      记忆: picked.map((n) => [
        n.shared ? "共同回忆" : layers[n.layer],
        n.text,
      ]),
      阶段观察: growth.map((g) => [g.period, g.ai, g.user]),
      用户印象仅供参考: b.insights
        .filter((i) => i.state !== "否认" && !blocked.has(i.source))
        .slice(0, 12)
        .map((i) => [i.state, i.confidence, i.text]),
      未完话题和期盼: reminders.map((t) => [t.kind, t.text, t.due]),
      最近的结果: b.threads
        .filter(
          (t) =>
            t.state !== "惦记中" &&
            !blocked.has(t.source) &&
            (!t.end || !blocked.has(t.end)) &&
            picked.some((n) => n.text === t.result),
        )
        .slice(0, 4)
        .map((t) => [t.kind, t.text, t.state, t.result]),
      七日摘要: b.summaries
        .filter((x) => now - x.end <= 7 * day)
        .slice(0, 12)
        .map((x) =>
          x.refs.some((t) => blocked.has(t))
            ? digest(recent.filter((m) => x.refs.includes(m.t)))
            : x.text,
        ),
      相关旧原文: recent
        .slice(0, -24)
        .filter((m) => m.me)
        .map((m) => ({ m, score: relevance(m.text, query) }))
        .filter((x) => x.score > 3)
        .sort((a, c) => c.score - a.score || c.m.t - a.m.t)
        .slice(0, 3)
        .map(({ m }) => [ymd(m.t), m.text]),
      日记摘录: b.entries
        .filter(
          (e) =>
            !["秘密日记", "梦境"].includes(e.kind) &&
            e.refs.every((t) => !blocked.has(t)),
        )
        .slice(0, 3)
        .map((e) => excerpt(e.text, 360)),
      上次主动联系: last?.care,
      本次主动素材: auto ? care(d, now).label : undefined,
    },
  };
}
