import { useState } from "react";
import Avatar from "@/components/social/Avatar";
import type { Persona } from "@/app/social/data";
import { coverImage } from "@/app/social/cover";

export type PostData = {
  id: number;
  persona: Persona;
  topic: string;
  img: string;
  text: string;
  created: number;
};

type Comment = { id: number; persona: Persona; text: string };

function timeAgo(created: number, now: number) {
  const s = Math.max(0, Math.floor((now - created) / 1000));
  if (s < 5) return "now";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h`;
}

function Verified() {
  return (
    <svg className="h-4 w-4 text-brand-blue shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-label="Verified">
      <path d="M12 2l2.4 1.8 3-.3 1 2.8 2.6 1.5-.9 2.9.9 2.9-2.6 1.5-1 2.8-3-.3L12 22l-2.4-1.8-3 .3-1-2.8L3 16.2l.9-2.9L3 10.4l2.6-1.5 1-2.8 3 .3L12 2zm-1.2 13.2l5-5-1.4-1.4-3.6 3.6-1.8-1.8L7.6 12l3.2 3.2z" />
    </svg>
  );
}

export default function Post({
  post,
  now,
  user,
  image,
}: {
  post: PostData;
  now: number;
  user: Persona;
  image?: string;
}) {
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(Math.floor(post.id % 9) + 3);
  const [reposted, setReposted] = useState(false);
  const [reposts, setReposts] = useState(Math.floor(post.id % 5) + 2);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [comments, setComments] = useState<Comment[]>([
    { id: post.id * 10 + 1, persona: post.persona, text: "This is huge — following closely." },
  ]);

  function addComment(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setComments((prev) => [...prev, { id: Date.now(), persona: user, text }]);
    setDraft("");
  }

  return (
    <article className="flex gap-3 px-4 py-3 border-b border-white/10 hover:bg-white/[0.03] transition-colors">
      <Avatar persona={post.persona} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="font-semibold text-white truncate">{post.persona.name}</span>
          {post.persona.verified && <Verified />}
          <span className="text-gray-500 truncate">@{post.persona.handle}</span>
          <span className="text-gray-600">·</span>
          <span className="text-gray-500 shrink-0">{timeAgo(post.created, now)}</span>
        </div>
        <p className="mt-1 text-[15px] leading-relaxed text-gray-200 whitespace-pre-wrap break-words">
          {post.text}
        </p>
        <img
          src={image || coverImage(post.topic, post.id)}
          alt={`${post.topic} news image`}
          className="mt-3 w-full h-auto rounded-2xl border border-white/10 bg-white/5"
          loading="lazy"
        />

        {/* Actions */}
        <div className="flex items-center justify-between mt-3 max-w-md text-gray-500 text-sm">
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 hover:text-brand-blue transition-colors"
            aria-label="Comments"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M21 15a4 4 0 01-4 4H7l-4 3V7a4 4 0 014-4h10a4 4 0 014 4v8z" /></svg>
            {comments.length}
          </button>
          <button
            onClick={() => {
              setReposted((r) => !r);
              setReposts((c) => c + (reposted ? -1 : 1));
            }}
            className={`flex items-center gap-1.5 transition-colors ${reposted ? "text-green-500" : "hover:text-green-500"}`}
            aria-label="Repost"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4m14 2v2a4 4 0 01-4 4H3" /></svg>
            {reposts}
          </button>
          <button
            onClick={() => {
              setLiked((l) => !l);
              setLikes((c) => c + (liked ? -1 : 1));
            }}
            className={`flex items-center gap-1.5 transition-colors ${liked ? "text-pink-500" : "hover:text-pink-500"}`}
            aria-label="Like"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" /></svg>
            {likes}
          </button>
          <span className="flex items-center gap-1.5 cursor-default">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z" /></svg>
            {(post.id * 13) % 90 + 10}
          </span>
        </div>

        {/* Comments thread */}
        {open && (
          <div className="mt-3 border-t border-white/10 pt-3 space-y-3">
            {comments.map((c) => (
              <div key={c.id} className="flex gap-2">
                <Avatar persona={c.persona} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-semibold text-white truncate">{c.persona.name}</span>
                    <span className="text-gray-500 truncate">@{c.persona.handle}</span>
                  </div>
                  <p className="text-sm text-gray-300 break-words">{c.text}</p>
                </div>
              </div>
            ))}
            <form onSubmit={addComment} className="flex gap-2 items-center">
              <Avatar persona={user} size={32} />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Post your reply"
                className="flex-1 rounded-full bg-white/5 border border-white/15 text-white text-sm px-4 py-1.5 focus:border-brand-blue focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="rounded-full bg-brand-blue text-white text-sm font-semibold px-4 py-1.5 hover:bg-brand-blueDark transition-colors disabled:opacity-40"
              >
                Reply
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}