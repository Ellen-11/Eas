import type { db, Message } from "./store";
import cat from "./cat.webp";

// Only match whole original sequences, never a keyword, nickname or date alone.
const previewRows: [string, boolean][] = [
  ["刚洗出来的照片里，第 11 张你笑得特别开心。", false],
  ["是不是我追泡泡那张？", true],
  ["猜对啦，给你留着呢。", false],
  ["今天路过一家小小的唱片店，门牌号是 11 号。", true],
  ["在海边那条老街上吗？", false],
  ["嗯！店里 11 点开门，下次一起去听听吧。", true],
  ["早呀，今天的云好像棉花糖。", false],
  ["看见了！我这边还有一朵像小鲸鱼", true],
  ["那我拍下来，给它取个名字。", false],
  ["明天 11 点还去海边拍照吗？", true],
  ["嗯，11 点在老地方见。想去看看上次那只小猫。", false],
  ["它还在那块大石头上晒太阳吗？", true],
  ["等我明天去找找它", false],
  ["要是遇见了，记得替我打个招呼～", true],
  ["好，明天拍给你看。", false],
];
const original: [string, boolean][] = [
  ["刚刚骑车路过海边", false],
  ["给你看看今天的海 🌊", false],
  ["[图片] 海边的小猫", false],
  ["好漂亮！还有一只小猫诶", true],
  ["它也在等日落吧", false],
  ["要不要一起听首歌？", false],
  ["海风来信", false],
];
const bio = "安静温柔的摄影系学生，喜欢骑车、海风和猫。偶尔会开玩笑。";
function startsWith(rows: Message[], sample: [string, boolean][]) {
  return sample.every(
    ([text, me], i) =>
      rows[i]?.text === text && !!rows[i].me === me && !rows[i].replyTo,
  );
}
export function removeSeed(data: typeof db) {
  const p = data.people[0],
    b = data.mind;
  const previewCount = startsWith(p.messages, previewRows)
    ? previewRows.length
    : 0;
  const rows = p.messages.slice(previewCount, previewCount + original.length);
  const standard =
    startsWith(rows, original) && rows[2].img === cat && rows[6].song;
  const note = p.notes.find(
    (n) =>
      n.text === "一起看了海边小猫的照片。" &&
      n.shared &&
      !n.source &&
      n.origin === "手动",
  );
  const post = data.posts.find(
    (x) =>
      x.id === 0 &&
      x.img === cat &&
      x.text === "今天的海风很轻，还有一位等日落的小朋友。",
  );
  const seeded =
    standard ||
    previewCount ||
    (note && post) ||
    (p.bio === bio && p.name === "林屿");
  if (!seeded) return;
  const removed = new Set(
    p.messages
      .splice(0, previewCount + (standard ? original.length : 0))
      .map((m) => m.t),
  );
  const derived = (item: { refs: number[] }) =>
    item.refs.length > 0 && item.refs.every((t) => removed.has(t));
  b.entries = b.entries.filter((e) => e.method !== "本机整理" || !derived(e));
  b.growth = b.growth.filter((g) => !derived(g));
  b.summaries = b.summaries.filter((s) => !derived(s));
  if (
    note &&
    note.status === "有效" &&
    !note.expires &&
    note.importance === 7 &&
    note.emotion === 4
  )
    p.notes = p.notes.filter((n) => n !== note);
  // Preserve any interactions the user added to the old post.
  if (post && !post.like && !post.comments.length)
    data.posts = data.posts.filter((x) => x !== post);
  if (p.bio === bio) p.bio = "";
  if (p.name === "林屿" && !p.bio && !p.nickname && !b.sections.ai.length)
    p.name = "";
  if (data.me.name === "小满" && !data.persona && !b.sections.user.length)
    data.me.name = "";
  if (p.face === "0") p.face = "";
  if (data.me.face === "7") data.me.face = "";
  b.versions = b.versions.filter(
    (v) =>
      v.profile.sections.length ||
      (v.role === "ai"
        ? v.profile.name !== "林屿" || v.profile.bio !== bio
        : v.profile.name !== "小满" || v.profile.bio),
  );
  if (
    b.life.join("|") ===
    "休息|起床和早餐|学习或工作|午休|处理自己的事|散步和晚餐|放松聊天"
  )
    b.life = Array(7).fill("");
  for (const id of [-1, 0]) {
    const card = data.cards[id];
    if (!card) continue;
    const old =
      id === 0
        ? [
            "把夏天拍下来，等冬天再看。",
            "男",
            "福建 · 厦门",
            "摄影,骑行,猫咪",
            "@0",
          ]
        : [
            "想把每个晴天都收藏起来。",
            "女",
            "浙江 · 杭州",
            "看海,听歌,旅行",
            "@1",
          ];
    const keys = ["signature", "gender", "location", "tags", "cover"] as const;
    // A gender or location alone cannot identify the original profile.
    const stock = keys.filter((key, i) => card[key] === old[i]).length >= 2;
    keys.forEach((key, index) => {
      if (!stock && (key === "gender" || key === "location")) return;
      if (card[key] === old[index]) card[key] = "";
    });
    const photos = id === 0 ? ["@2", "@cat", "@3"] : ["@3", "@2", "@cat"];
    if (photos.every((src, i) => card.photos[i] === src))
      card.photos.splice(0, photos.length);
  }
  if (
    !p.name &&
    !p.messages.length &&
    !data.couplePosts.length &&
    !p.anniversary &&
    !b.entries.length &&
    !data.endpoint
  ) {
    data.coupleAI = false;
    b.autoJournal = false;
  }
}
