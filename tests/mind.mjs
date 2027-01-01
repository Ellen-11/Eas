import assert from "node:assert/strict";
import * as M from "../src/mind.ts";
const now = Date.now(),
  day = M.day;
function book() {
  const d = {
    people: [{ name: "林", bio: "", messages: [], notes: [], anniversary: "" }],
    me: { name: "我" },
    persona: "",
    mind: M.emptyMind(),
  };
  const p = d.people[0],
    b = d.mind;
  assert.equal(b.autoJournal, false);
  b.autoJournal = true; // Journal scenarios opt in.
  const say = (
    text,
    t = (p.messages.at(-1)?.t || now - 1000) + 1,
    me = true,
  ) => {
    const m = { text, t, me };
    p.messages.push(m);
    M.observe(d, m);
    return m;
  };
  return { d, p, b, say };
}
{
  const { d, b } = book();
  for (const who of ["ai", "user"]) {
    for (let i = 0; i < 25; i++)
      M.setProfile(d, who, { name: "A" + i, bio: "V" + i, sections: [] });
    assert.equal(b.versions.filter((v) => v.role === who).length, 20);
    M.setProfile(d, who, b.versions.find((v) => v.role === who).profile);
    assert.equal(M.profile(d, who).bio, "V23");
  }
  assert.equal(b.versions.length, 40);
}
{
  const { d, p, b, say } = book();
  say("我喜欢桃子");
  say("我不喜欢桃子了");
  assert.equal(p.notes[0].status, "已修订");
  say("我叫小花");
  say("我叫小林");
  assert.equal(
    p.notes.filter((n) => n.layer === "core" && M.active(n)).length,
    1,
  );
  assert.ok(b.audit.some((e) => e.action === "核心反证"));
  say("暗号：月亮=我想你");
  say("暗号：月亮=去散步");
  assert.deepEqual(M.contextFor(d, "今晚看月亮").data.世界书, [
    ["月亮", "去散步"],
  ]);
  assert.deepEqual(M.contextFor(d, "晴天").data.世界书, []);
  say("切换语气");
  assert.ok(b.molly);
  say("恢复语气");
  assert.ok(!b.molly);
  say("明天有面试");
  // Holiday greetings take priority over pending threads.
  let followUp = now + day;
  while (M.calendar(d.people[0], followUp)) followUp += day;
  assert.equal(M.care(d, followUp).source, b.threads[0].source);
  say("面试通过了");
  assert.equal(b.threads[0].state, "已解决");
  say("我希望旅行");
  say("旅行取消了");
  assert.equal(b.threads[0].state, "落空");
  const m = say("今天好难过");
  assert.equal(b.depth, "需要陪伴");
  assert.equal(M.emotion(b, now + day).label, "平静");
  M.consider(d, m, { quote: "虚构", layer: "core" });
  assert.ok(!p.notes.find((n) => n.text === "虚构"));
  M.consider(d, m, { type: "判断", text: "可能累了", quote: "难过" });
  assert.equal(b.insights[0].state, "待确认");
  M.forgetSource(d, m);
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("可能累了"));
}
{
  const { d, p, b, say } = book();
  const first = say("我喜欢木瓜", now - 10 * day);
  for (let i = 1; i < 100; i++) say("甲" + i, first.t + i, i % 2 === 0);
  const second = say("我喜欢青柠", now - 2 * day);
  for (let i = 1; i < 107; i++) say("乙" + i, second.t + i, i % 2 === 0);
  M.maintain(d, now);
  assert.equal(b.summaries.length, 2);
  assert.equal(M.contextFor(d, "").data.七日摘要.length, 1);
  assert.equal(b.entries.filter((e) => e.kind === "秘密日记").length, 2);
  assert.ok(b.growth.some((g) => g.user && g.ai));
  M.grow(d, now);
  assert.ok(
    ["周记", "月记", "年记"].every((k) => b.growth.some((g) => g.kind === k)),
  );
  for (const e of b.entries)
    if (["秘密日记", "梦境"].includes(e.kind)) e.text = "私密日记不外传";
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("私密日记不外传"));
  const n = p.notes.find((x) => x.source === second.t);
  n.expires = M.ymd(now - day);
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("青柠"));
  n.expires = "";
  const proactive = say("想起青柠", now - 100, false);
  proactive.care = { label: n.text, factId: n.t, source: n.source };
  say("请忘记青柠");
  assert.equal(n.status, "已遗忘");
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("青柠"));
  assert.ok(p.messages.includes(second));
  M.maintain(d, now, true);
  assert.equal(b.summaries.length, 2);
  const memo = M.remember(d, M.fact("买了绿茶", "memo"));
  M.maintain(d, now + 40 * day);
  assert.equal(memo.status, "已淡忘");
}
{
  const { d, p, b, say } = book();
  const m = say("我喜欢蓝莓");
  M.remember(d, { ...M.fact("我：" + m.text, "long_term", m.t), shared: true });
  say("请忘记蓝莓");
  assert.equal(p.notes.filter((x) => x.status === "已遗忘").length, 2);
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("蓝莓"));
  const manual = M.remember(d, M.fact("我叫阿南", "core"));
  say("我叫阿北", manual.t + 1000);
  M.maintain(d, now + day);
  assert.ok(!M.active(manual));
  assert.ok(b.audit.find((a) => a.action === "核心反证审计"));
}
{
  const { d, b, say } = book();
  const end = new Date(2024, 11, 31, 23, 54).getTime();
  say("我每天都画画", end);
  say("好呀，我来当模特", end + 1000, false);
  M.maintain(d, end + 8 * day);
  assert.deepEqual(new Set(b.entries.map((e) => e.kind)), new Set(M.kinds));
  assert.equal(b.growth.length, 3);
  const entry = b.entries.find((e) => e.kind === "年记");
  M.writeEntry(b, { ...entry, method: "手动编辑", text: "年末手记" });
  M.maintain(d, end + 9 * day);
  assert.equal(b.entries.find((e) => e.kind === "年记").text, "年末手记");
}
console.log(
  "Persona, corrections, expiry, forgetting, recall, 100-message summaries, journals, growth, lore, mood, claims & follow-ups passed",
);

{
  const { d, p, b, say } = book();
  const m = say("我喜欢龙眼");
  const reply = say("龙眼很好吃", m.t + 1, false);
  reply.replyTo = m.t;
  const follow = say("明天还吃吗", m.t + 2, false);
  follow.care = { label: m.text, source: m.t, factId: p.notes[0].t };
  M.remember(d, { ...M.fact("一起买龙眼", "long_term", m.t), shared: true });
  M.remember(d, M.fact("另一条独立记忆"));
  const { refs } = M.compose(d, "日记", now, [m, reply, follow]);
  M.retire(d, p.notes[0], "已遗忘", "测试");
  assert.deepEqual(M.usableRecords(d, refs), []);
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("龙眼"));
  assert.deepEqual(
    M.recall(d, "").map((n) => n.text),
    ["另一条独立记忆"],
  );
  M.forgetSource(d, m);
  M.consider(d, m, { quote: "龙眼", layer: "core" });
  assert.equal(follow.care, undefined);
  assert.ok(!M.visible(d, m));
  assert.ok(!p.notes.some((n) => n.source === m.t));
  assert.ok(!JSON.stringify(M.contextFor(d, "")).includes("龙眼"));
}
{
  const { d, p, b, say } = book();
  const m = say("我喜欢下雨吗？");
  M.consider(d, m, { quote: "我喜欢下雨", layer: "core" });
  assert.equal(p.notes.length, 0);
  const older = say("我叫阿一");
  say("我叫阿二");
  M.consider(d, older, { quote: "我叫阿一", layer: "core" });
  assert.deepEqual(
    M.recall(d, "").map((n) => n.text),
    ["我叫阿二"],
  );
  const dayStart = new Date(2025, 1, 2, 10, 30).getTime();
  const first = say("以前", dayStart);
  M.writeEntry(b, M.compose(d, "日记", first.t));
  say("后来", dayStart + 1000);
  M.maintain(d, dayStart + day, true);
  M.maintain(d, dayStart + day, true);
  const rows = b.entries.filter(
    (e) => e.kind === "日记" && e.period === M.ymd(first.t),
  );
  assert.equal(rows.length, 1);
  assert.ok(rows[0].text.includes("后来"));
  console.log(
    "Linked replies, source deletion, fact checks and journal idempotence passed",
  );
}
{
  const { d, b } = book();
  b.lore = ["app", "molly"].map(mode => ({
    title: mode, text: "限定", enabled: true, keys: "不使用旧触发词", requires_mode: mode,
  }));
  const titles = (...args) => M.contextFor(d, "", ...args).lore.map(x=>x.title);
  assert.deepEqual(titles(), ["app"]);
  assert.deepEqual(titles(true), []);
  assert.deepEqual(titles(false, now, false), []);
  b.molly = true;
  assert.deepEqual(titles(), ["app","molly"]);
  b.lore[1].enabled = false;
  assert.deepEqual(titles(), ["app"]);
  console.log("Private chat, custom tone and disabled worldbook rules passed");
}
