"use client";

import { useEffect, useRef, useState } from "react";
import { useVideoController } from "./VideoContext";
import Avatar from "@/components/social/Avatar";
import { fetchComments, type CommentView, type PostView, type Profile } from "@/lib/social-store";

function Clip({ src, outlet, pid }: { src: string; outlet?: string; pid: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { register, unregister, requestPlay } = useVideoController();
  const [mounted, setMounted] = useState(false);
  const isYouTube = src.includes("youtube.com/embed");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const play = () => {
      if (isYouTube) {
        iframeRef.current?.contentWindow?.postMessage('{"event":"command","func":"playVideo","args":""}', "*");
      } else {
        videoRef.current?.play().catch(() => {});
      }
    };
    const pause = () => {
      if (isYouTube) {
        iframeRef.current?.contentWindow?.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*");
      } else {
        videoRef.current?.pause();
      }
    };
    register(pid, play, pause);
    return () => unregister(pid);
  }, [pid, register, unregister, isYouTube]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setMounted(true);
            requestPlay(pid);
          }
        }
      },
      { rootMargin: "200px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [pid, requestPlay]);

  const outletLabel = outlet ? (
    <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white uppercase">{outlet}</span>
  ) : null;

  if (!mounted) {
    return (
      <div ref={ref} className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
        {outletLabel}
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <svg className="h-10 w-10 text-white/70" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
        </div>
        <div className="absolute inset-0" />
      </div>
    );
  }

  if (isYouTube) {
    return (
      <div ref={ref} className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
        {outletLabel}
        <iframe
          ref={iframeRef}
          src={src}
          title="News video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="h-full w-full"
          style={{ border: "none" }}
        />
        <div className="absolute inset-0" />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
      {outletLabel}
      <video
        ref={videoRef}
        src={src}
        muted
        loop
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0" />
    </div>
  );
}

function ago(created: string) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(created).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h`;
}

export default function RealPost({
  pv,
  me,
  following,
  image,
  video,
  outlet,
  pid,
  onLike,
  onRepost,
  onComment,
  onFollow,
}: {
  pv: PostView;
  me: Profile;
  following: boolean;
  image?: string;
  video?: string;
  outlet?: string;
  pid?: string;
  onLike: () => void;
  onRepost: () => void;
  onComment: (text: string) => void;
  onFollow: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [comments, setComments] = useState<CommentView[] | null>(null);

  async function toggleComments() {
    const next = !open;
    setOpen(next);
    if (next && comments === null) {
      try {
        setComments(await fetchComments(pv.id));
      } catch {
        setComments([]);
      }
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onComment(text);
    setDraft("");
    setComments((prev) => [
      ...(prev ?? []),
      { id: `tmp-${Date.now()}`, author: me, body: text, created: new Date().toISOString() },
    ]);
  }

  const persona = {
    name: pv.author?.name ?? "Unknown",
    handle: pv.author?.username ?? pv.author?.id?.slice(0, 6) ?? "",
    from: pv.author?.from_color ?? "#3b82f6",
    to: pv.author?.to_color ?? "#9b72f2",
    logo: pv.author?.logo,
  };

  return (
    <article className="flex gap-3 px-4 py-3 border-b border-white/10 hover:bg-white/[0.03] transition-colors">
      <Avatar persona={persona} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="font-semibold text-white truncate">{pv.author?.name ?? "Unknown"}</span>
          <span className="text-gray-500 truncate">@{persona.handle}</span>
          <span className="text-gray-600">·</span>
          <span className="text-gray-500 shrink-0">{ago(pv.created)}</span>
          {pv.author?.id !== me?.id && (
            <button
              onClick={onFollow}
              className={`ml-auto text-xs font-semibold rounded-full px-3 py-0.5 border transition-colors ${
                following ? "border-white/20 text-gray-400" : "border-brand-blue text-brand-blue hover:bg-brand-blue/10"
              }`}
            >
              {following ? "Following" : "Follow"}
            </button>
          )}
        </div>
        <p className="mt-1 text-[15px] leading-relaxed text-gray-200 whitespace-pre-wrap break-words">{pv.body}</p>
        {video ? (
          <Clip src={video} outlet={outlet} pid={pid ?? pv.id} />
        ) : (
          image && (
            <img src={image} alt={`${pv.topic} image`} className="mt-3 w-full h-auto rounded-2xl border border-white/10 bg-white/5" loading="lazy" />
          )
        )}

        <div className="flex items-center justify-between mt-3 max-w-md text-gray-500 text-sm">
          <button onClick={toggleComments} className="flex items-center gap-1.5 hover:text-brand-blue transition-colors">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M21 15a4 4 0 01-4 4H7l-4 3V7a4 4 0 014-4h10a4 4 0 014 4v8z" /></svg>
            {pv.commentCount}
          </button>
          <button onClick={onRepost} className={`flex items-center gap-1.5 transition-colors ${pv.reposted ? "text-green-500" : "hover:text-green-500"}`}>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4m14 2v2a4 4 0 01-4 4H3" /></svg>
            {pv.repostCount}
          </button>
          <button onClick={onLike} className={`flex items-center gap-1.5 transition-colors ${pv.liked ? "text-pink-500" : "hover:text-pink-500"}`}>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill={pv.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" /></svg>
            {pv.likeCount}
          </button>
        </div>

        {open && (
          <div className="mt-3 border-t border-white/10 pt-3 space-y-3">
            {comments === null ? (
              <p className="text-gray-500 text-sm">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="text-gray-500 text-sm">No comments yet. Start the discussion.</p>
            ) : (
              comments.map((c) => {
                const cp = { name: c.author.name, handle: c.author.username ?? c.author.id?.slice(0, 6) ?? "", from: c.author.from_color, to: c.author.to_color };
                return (
                  <div key={c.id} className="flex gap-2">
                    <Avatar persona={cp} size={32} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-semibold text-white truncate">{c.author.name}</span>
                        <span className="text-gray-500 truncate">@{cp.handle}</span>
                      </div>
                      <p className="text-sm text-gray-300 break-words">{c.body}</p>
                    </div>
                  </div>
                );
              })
            )}
            <form onSubmit={submit} className="flex gap-2 items-center">
              <Avatar persona={{ name: me.name, handle: me.username ?? "me", from: me.from_color, to: me.to_color }} size={32} />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Post your reply"
                className="flex-1 rounded-full bg-white/5 border border-white/15 text-white text-sm px-4 py-1.5 focus:border-brand-blue focus:outline-none"
              />
              <button type="submit" disabled={!draft.trim()} className="rounded-full bg-brand-blue text-white text-sm font-semibold px-4 py-1.5 hover:bg-brand-blueDark transition-colors disabled:opacity-40">
                Reply
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}