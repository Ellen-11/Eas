import { useEffect, useRef, useState } from "react";
import { BookHeart, Image, MessageCircle, Trash2, X } from "lucide-react";
import { Avatar } from "./avatar";
import { ownerOf } from "./cards";
import {
  db,
  photo,
  save,
  stamp,
  type CoupleComment,
  type CouplePost,
} from "./store";
import "./couple.css";

import {
  cancelCoupleActivity,
  coupleStatus,
  onCoupleSubmission,
} from "./coupleActivity";

const name = (author: CoupleComment["author"]) => ownerOf(author).name || (author === -1 ? "我" : "角色");

function Composer({
  post,
  reply,
  close,
}: {
  post?: CouplePost;
  reply?: CoupleComment;
  close?: () => void;
}) {
  const [text, setText] = useState("");
  const [pic, setPic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (post) field.current?.scrollIntoView({ block: "nearest" });
  }, [post]);

  function publish() {
    if (busy || (!text.trim() && !pic)) return;
    const item = { author: -1 as const, text: text.trim() };
    if (post) {
      const comment = {
        ...item,
        t: Math.max(Date.now(), (post.comments.at(-1)?.t ?? 0) + 1),
        replyTo: reply?.t,
      };
      post.comments.push(comment);
      onCoupleSubmission(post, comment);
      close?.();
    } else {
      const created = {
        ...item,
        t: Math.max(Date.now(), (db.couplePosts[0]?.t ?? 0) + 1),
        img: pic || undefined,
        comments: [],
      };
      db.couplePosts.unshift(created);
      onCoupleSubmission(created);
      setText("");
      setPic("");
      setError("");
    }
  }
  const action = reply ? "回复" : post ? "评论" : "动态";
  return (
    <div className="coupleComposer">
      <div className="row">
        <Avatar owner={-1} size={28} plain />
        <strong className="grow">{db.me.name || "我"}</strong>
        {close ? (
          <button onClick={close} aria-label="取消评论">
            <X size={18} />
          </button>
        ) : (
          <small>存于本机</small>
        )}
      </div>
      {reply && (
        <div className="replyQuote">
          回复 {name(reply.author)}：{reply.text}
        </div>
      )}
      <textarea
        ref={field}
        rows={2}
        disabled={busy}
        aria-label={action + "内容"}
        placeholder={reply ? "写回复…" : post ? "写评论…" : "分享今天的小事…"}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {pic && (
        <button
          className="coupleThumb"
          aria-label="移除照片"
          onClick={() => setPic("")}
        >
          <img alt="待发布照片" src={pic} />
          <X size={16} />
        </button>
      )}
      {error && <small role="alert">{error}</small>}
      <div className="row">
        {!post && (
          <label className="upload">
            <Image size={18} />
            照片
            <input
              hidden
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                setError("");
                try {
                  setPic(await photo(file));
                } catch {
                  setError("无法读取图片，请换一张试试");
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
        )}
        <span className="spacer" />
        <button
          className="primary"
          disabled={busy || (!text.trim() && !pic)}
          onClick={publish}
        >
          {post ? "发送" : "发布"}
        </button>
      </div>
    </div>
  );
}

function Moment({
  post,
  view,
}: {
  post: CouplePost;
  view: (image: string) => void;
}) {
  const [target, setTarget] = useState<CoupleComment | null | undefined>(
    undefined,
  );
  const comments = new Map(post.comments.map((c) => [c.t, c]));
  return (
    <div className="couplePost">
      <div className="row">
        <Avatar owner={post.author} size={36} plain />
        <strong className="grow">{name(post.author)}</strong>
        <time>{stamp(post.t)}</time>
        <button
          aria-label="删除动态"
          onClick={() => {
            if (!confirm("删除这条动态和下面的所有评论？")) return;
            db.couplePosts = db.couplePosts.filter((m) => m !== post);
            save();
          }}
        >
          <Trash2 size={16} />
        </button>
      </div>
      {post.text && <div className="coupleText">{post.text}</div>}
      {post.img && (
        <button className="couplePhoto" onClick={() => view(post.img!)}>
          <img alt="动态照片" src={post.img} />
        </button>
      )}
      <button className="openComment" onClick={() => setTarget(null)}>
        <MessageCircle size={16} />
        评论{post.comments.length > 0 && " " + post.comments.length}
      </button>
      {post.comments.length > 0 && (
        <div className="coupleThread">
          {post.comments.map((c) => {
            const parent = c.replyTo && comments.get(c.replyTo);
            return (
              <div key={c.t} className="coupleComment">
                <div className="row">
                  <strong className="grow">
                    {name(c.author)}
                    {parent ? " 回复 " + name(parent.author) : ""}
                  </strong>
                  <time>{stamp(c.t)}</time>
                  <button onClick={() => setTarget(c)}>回复</button>
                  <button
                    aria-label="删除评论"
                    onClick={() => {
                      if (!confirm("删除这条评论？已有回复会保留。")) return;
                      post.comments = post.comments.filter((x) => x !== c);
                      if (target === c) setTarget(undefined);
                      save();
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
                {c.replyTo && (
                  <div className="replyQuote">
                    {parent ? parent.text : "原评论已删除"}
                  </div>
                )}
                <div className="coupleText">{c.text}</div>
              </div>
            );
          })}
        </div>
      )}
      {target !== undefined && (
        <Composer
          key={target?.t ?? "comment"}
          post={post}
          reply={target ?? undefined}
          close={() => setTarget(undefined)}
        />
      )}
    </div>
  );
}

export function CoupleFeed({
  view,
  showMemories,
}: {
  view: (image: string) => void;
  showMemories: () => void;
}) {
  return (
    <div className="coupleFeed">
      <div className="row">
        <h4>两人动态</h4>
        <span className="spacer" />
        <button onClick={showMemories}>
          <BookHeart size={16} />
          共同回忆
        </button>
      </div>
      <Composer />
      {db.mind.gateway ? (
        <small>旧版网关不支持情侣空间工具。</small>
      ) : (
        <div className="coupleSettings">
          <label>
            <input
              type="checkbox"
              checked={db.coupleAI}
              onChange={(e) => {
                db.coupleAI = e.target.checked;
                if (!db.coupleAI) cancelCoupleActivity();
                save();
              }}
            />
            AI 自主互动
          </label>
          {db.coupleAI && (
            <small>
              {db.pool.enabled
                ? "聊天和主动消息可读取近期动态。发布或留言会请求模型结合人设、相关记忆和近期聊天决定是否互动。空间照片不上传，模型调用可能产生费用。"
                : "连接模型后，对方可自主发动态、评论和回复。"}
            </small>
          )}
          {coupleStatus && <small role="status">{coupleStatus}</small>}
        </div>
      )}

      {db.couplePosts.length === 0 && (
        <p>还没有动态，和对方分享第一件小事吧。</p>
      )}
      {db.couplePosts.map((post) => (
        <Moment key={post.t} post={post} view={view} />
      ))}
    </div>
  );
}
