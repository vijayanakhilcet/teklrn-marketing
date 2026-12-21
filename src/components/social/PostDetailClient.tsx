"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PublicComment, PublicPost } from "@/lib/social-public";
import Avatar from "@/components/social/Avatar";
import CrossSellCallout from "@/components/social/CrossSellCallout";

type Detail = {
  post: PublicPost & { liked: boolean; unlocked: boolean };
  comments: PublicComment[];
};

function personaFrom(p: {
  id: string;
  name: string;
  username: string | null;
  from_color: string;
  to_color: string;
  verified?: boolean;
}) {
  return {
    name: p.name,
    handle: p.username?.replace(/^@/, "") || p.id.slice(0, 8),
    from: p.from_color,
    to: p.to_color,
    verified: p.verified,
  };
}

export default function PostDetailClient({ id }: { id: string }) {
  const [data, setData] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/social/posts/${id}`, { cache: "no-store" });
      if (res.ok) setData((await res.json()) as Detail);
      else setError("Could not load this post.");
    } catch {
      setError("Could not load this post.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    fetch("/api/social/auth")
      .then((r) => r.json())
      .then((d) => setUserId(d?.user?.id ?? null))
      .catch(() => {});
  }, [load]);

  async function interact(action: "like" | "repost") {
    if (!userId) return;
    setBusy(true);
    try {
      await fetch("/api/social/interact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: id, userId, action }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !userId) return;
    setBusy(true);
    try {
      await fetch("/api/social/interact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: id, userId, action: "comment", content: body }),
      });
      setDraft("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    if (!userId) {
      window.location.href = "/";
      return;
    }
    const res = await fetch(`/api/social/posts/${id}/checkout`, { method: "GET" });
    if (res.redirected) {
      window.location.href = res.url;
      return;
    }
    const data = await res.json().catch(() => null);
    if (data?.url) window.location.href = data.url;
  }

  async function share() {
    const url = `${window.location.origin}/social/post/${id}`;
    try {
      await navigator.share({ url });
    } catch {
      await navigator.clipboard.writeText(url);
    }
  }

  async function tip() {
    if (!userId) {
      window.location.href = "/";
      return;
    }
    if (!post.author_id) return;
    const input = window.prompt("Tip the creator (USD):", "5");
    const amount = Number(input);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const res = await fetch("/api/social/tip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creatorId: post.author_id,
        postId: post.id,
        amountCents: Math.round(amount * 100),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      window.alert(data.error ?? "Tip failed");
      return;
    }
    window.location.href = data.url;
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="h-4 w-1/3 animate-pulse rounded bg-white/10" />
        <div className="mt-6 h-96 animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-gray-400">
        {error ?? "Post not found."}
      </div>
    );
  }

  const { post, comments } = data;
  const locked = Boolean(post.is_paid) && !post.unlocked;
  const preview = locked ? post.body.slice(0, 400) : post.body;
  const showCrossSell = post.topic === "Tech" || post.topic === "AI" || post.body.includes("```");

  return (
    <article className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/social" className="text-sm text-brand-blue hover:underline">
        ← Back to Social
      </Link>

      <header className="mt-4 flex items-center gap-3">
        <Avatar persona={personaFrom({
          id: post.author_id ?? post.id,
          name: post.author_name ?? post.author_username ?? "Anonymous",
          username: post.author_username,
          from_color: post.author_from_color ?? "#3b82f6",
          to_color: post.author_to_color ?? "#9b72f2",
          verified: Boolean(post.author_verified),
        })} />
        <div className="min-w-0 flex-1">
          <Link
            href={post.author_username ? `/social/u/${encodeURIComponent(post.author_username.replace(/^@/, ""))}` : "/social"}
            className="font-semibold text-white hover:underline"
          >
            {post.author_name ?? post.author_username ?? "Anonymous"}
          </Link>
          <p className="text-xs text-gray-400">
            {post.author_username ? `@${post.author_username.replace(/^@/, "")} · ` : ""}
            {new Date(post.created_at).toLocaleString()}
          </p>
        </div>
        {post.is_paid && (
          <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
            Paid post
          </span>
        )}
      </header>

      {post.img_url && (
        <img
          src={post.img_url}
          alt={post.body.slice(0, 120)}
          className="mt-4 w-full rounded-2xl border border-white/10 bg-white/5"
        />
      )}
      {post.video_url && (
        <video src={post.video_url} controls className="mt-4 w-full rounded-2xl border border-white/10 bg-black" />
      )}

      <div className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-gray-100">
        {preview}
        {locked && (
          <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm text-amber-200">
              This is a paid post. Unlock the full thread for{" "}
              {post.price_cents != null ? `$${(post.price_cents / 100).toFixed(2)}` : "a small fee"}.
            </p>
            <button
              onClick={unlock}
              className="mt-3 rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blueDark"
            >
              Unlock post
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-4 text-sm text-gray-400">
        <button
          onClick={() => interact("like")}
          disabled={busy || !userId}
          className="flex items-center gap-1 hover:text-white disabled:opacity-50"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill={post.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-7-4.35-7-9a4 4 0 017-2.65A4 4 0 0119 12c0 4.65-7 9-7 9z" />
          </svg>
          {post.like_count ?? 0}
        </button>
        <button
          onClick={() => interact("repost")}
          disabled={busy || !userId}
          className="flex items-center gap-1 hover:text-white disabled:opacity-50"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v6h6M20 20v-6h-6M5 10l7-7 7 7M19 14l-7 7-7-7" />
          </svg>
          {post.repost_count ?? 0}
        </button>
        <button onClick={share} className="hover:text-white">
          Share
        </button>
        {post.author_id && (
          <button onClick={tip} className="hover:text-amber-300">
            Tip
          </button>
        )}
      </div>

      {showCrossSell && <CrossSellCallout />}

      <section className="mt-6 border-t border-white/10 pt-4">
        <h3 className="mb-3 font-semibold text-white">
          Comments ({comments.length})
        </h3>
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-2 text-sm">
              <Avatar persona={personaFrom(c.author)} />
              <div>
                <p className="text-gray-200">{c.body}</p>
                <p className="text-xs text-gray-500">
                  {c.author.name}@{c.author.username ?? "anon"} ·{" "}
                  {new Date(c.created).toLocaleString()}
                </p>
              </div>
            </li>
          ))}
          {comments.length === 0 && <li className="text-gray-500">No comments yet.</li>}
        </ul>

        {userId ? (
          <form onSubmit={submitComment} className="mt-3 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a comment…"
              className="flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none"
            />
            <button
              disabled={busy || !draft.trim()}
              className="rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Reply
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-gray-400">
            <Link href="/" className="text-brand-blue hover:underline">
              Sign in
            </Link>{" "}
            to comment.
          </p>
        )}
      </section>
    </article>
  );
}