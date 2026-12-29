import { contextFor } from "./mind";
import {
  db,
  generate,
  save,
  warn,
  type CouplePost,
  type CoupleComment,
} from "./store";
import {
  applyCoupleTool,
  coupleInstructions,
  coupleSnapshot,
  readCoupleTool,
  type CoupleTool,
  type Snapshot,
} from "./coupleTools";

let controller = new AbortController();
let queue = Promise.resolve();
export let coupleStatus = "";

export function cancelCoupleActivity() {
  controller.abort();
  controller = new AbortController();
  queue = Promise.resolve();
  coupleStatus = "";
}

export function commitCoupleAction(snapshot: Snapshot, action: CoupleTool) {
  if (!db.coupleAI || db.mind.gateway || warn) return;
  const result = applyCoupleTool(db.couplePosts, snapshot, action);
  if (result) {
    void save();
    return db.people[0].name + result;
  }
}

// Local demonstration never sends data, and can leave an event unanswered.
function demo(
  post: CouplePost,
  comment?: CoupleComment,
): CoupleTool | undefined {
  const text = comment?.text ?? post.text;
  const response = /累|难过|委屈|伤心/.test(text)
    ? "抱抱你。慢慢说，我听着。"
    : /想你|想我/.test(text)
      ? "我也在想你，刚好被你抓到了。"
      : /一起|要不要/.test(text)
        ? "好啊，说好了，算我一个！"
        : /晚安/.test(text)
          ? "晚安，做个好梦。"
          : undefined;
  if (response)
    return {
      name: comment ? "couple_reply" : "couple_comment",
      text: response,
      postId: String(post.t),
      commentId: comment?.t.toString(),
    };
}

async function decide(
  post: CouplePost,
  comment: CoupleComment | undefined,
  signal: AbortSignal,
  snapshot: Snapshot,
) {
  if (!db.pool.enabled) return demo(post, comment);
  const { data, recent } = contextFor(db, comment?.text ?? post.text);
  const raw = await generate(
    "space",
    [
      {
        role: "system",
        coupleTools: true,
        content:
          "你是恋人角色，刚在情侣空间看到对方的更新。本轮只处理空间，不发送聊天消息。" +
          coupleInstructions +
          "优先针对本次更新决定是否互动。无需互动就只返回 {}。不要输出草稿。",
      },
      {
        role: "user",
        content: JSON.stringify({
          角色: data.角色,
          用户称呼: data.称呼,
          表达习惯: data.表达习惯,
          禁止话术: data.禁止话术,
          情绪: data.情绪,
          时间: data.当地时间,
          生活: data.生活,
          相关记忆: data.记忆.slice(0, 5),
          近期聊天: recent
            .slice(-6)
            .map((m) => [m.me ? "恋人" : "你", m.text.slice(0, 200)]),
          动态: snapshot[0],
          本次更新: comment
            ? { commentId: String(comment.t) }
            : { postId: String(post.t) },
        }),
      },
    ],
    signal,
  );
  signal.throwIfAborted();
  try {
    return readCoupleTool(
      JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi, ""))?.coupleTool,
    );
  } catch {
    // Plain model prose is never published as a tool call.
    return;
  }
}

// Only user submissions enqueue a turn. Keep it alive when the panel closes,
// and serialize bursts so the next decision sees earlier replies.
export function onCoupleSubmission(post: CouplePost, comment?: CoupleComment) {
  const persisted = save();
  if (!db.coupleAI || db.mind.gateway) return;
  const signal = controller.signal;
  const active = () =>
    !signal.aborted &&
    db.coupleAI &&
    !db.mind.gateway &&
    db.couplePosts.includes(post) &&
    (!comment || post.comments.includes(comment));
  queue = queue.then(async () => {
    if (!(await persisted) || !active() || warn) return;
    coupleStatus = "对方正在查看…";
    let changed = false;
    try {
      const snapshot = coupleSnapshot(db.couplePosts, post, comment);
      const tool = await decide(post, comment, signal, snapshot);
      if (!active()) return;
      coupleStatus = "";
      if (tool) changed = !!commitCoupleAction(snapshot, tool);
    } catch (e) {
      if (active())
        coupleStatus =
          e instanceof Error && e.name !== "AbortError"
            ? "空间互动未完成 · " + e.message
            : "";
    } finally {
      if (!signal.aborted && !changed) {
        if (!active()) coupleStatus = "";
        void save();
      }
    }
  });
}
