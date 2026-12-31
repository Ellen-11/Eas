import { useEffect, useRef, useState } from "react";
import { MessageCircle, Trash2, X } from "lucide-react";
import { Avatar } from "./avatar";
import { ownerOf } from "./cards";
import { db, save, stamp, type CoupleComment, type CouplePost } from "./store";
import "./couple.css";
import { MomentComposer } from "./MomentComposer";

import { coupleStatus, onCoupleSubmission } from "./coupleActivity";

const name = (author: CoupleComment["author"]) =>
  ownerOf(author).name || (author === -1 ? "我" : "角色");

function CommentComposer({
  post,
  reply,
  close,
}: {
  post: CouplePost;
  reply?: CoupleComment;
  close: () => void;
}) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.scrollIntoView({ block: "nearest" });
  }, [post]);

  function publish() {
    if (!text.trim()) return;
    const comment = {
      author: -1 as const,
      text: text.trim(),
      t: Math.max(Date.now(), (post.comments.at(-1)?.t ?? 0) + 1),
      replyTo: reply?.t,
    };
    post.comments.push(comment);
    onCoupleSubmission(post, comment);
    close();
  }
  return (
    <div className="coupleComposer">
      <div className="row">
        <Avatar owner={-1} size={28} plain />
        <strong className="grow">{db.me.name || "我"}</strong>
        <button onClick={close} aria-label="取消评论">
          <X size={18} />
        </button>
      </div>
      {reply && (
        <div className="replyQuote">
          回复 {name(reply.author)}：{reply.text}
        </div>
      )}
      <textarea
        ref={field}
        rows={2}
        aria-label={reply ? "回复内容" : "评论内容"}
        placeholder={reply ? "写回复…" : "写评论…"}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row">
        <span className="spacer" />
        <button className="primary" disabled={!text.trim()} onClick={publish}>
          发送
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
        <CommentComposer
          key={target?.t ?? "comment"}
          post={post}
          reply={target ?? undefined}
          close={() => setTarget(undefined)}
        />
      )}
    </div>
  );
}

export function CoupleFeed({ view }: { view: (image: string) => void }) {
  return (
    <div className="coupleFeed">
      <MomentComposer />
      {db.coupleAI && !db.mind.gateway && coupleStatus && (
        <small role="status">{coupleStatus}</small>
      )}
      {db.couplePosts.length === 0 && <p>还没有动态</p>}
      {db.couplePosts.map((post) => (
        <Moment key={post.t} post={post} view={view} />
      ))}
    </div>
  );
}
