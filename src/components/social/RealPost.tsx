"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/social/Avatar";
import Carousel from "@/components/social/Carousel";
import MediaPlayer from "@/components/social/MediaPlayer";
import { fetchComments, type CommentView, type PostView, type Profile } from "@/lib/social-store";
import { usePro } from "@/components/social/use-pro";

function ago(created: string) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(created).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h`;
}

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function RealPost({
  pv,
  me,
  following,
  bookmarked = false,
  trending = false,
  onHashtagClick,
  onLike,
  onRepost,
  onComment,
  onFollow,
  onBookmark,
  onShare,
  onShareEarn,
  onReport,
  onToggleComments,
}: {
  pv: PostView;
  me: Profile;
  following: boolean;
  bookmarked?: boolean;
  trending?: boolean;
  onHashtagClick?: (tag: string) => void;
  onLike: () => void;
  onRepost: () => void;
  onComment: (text: string) => void;
  onFollow: () => void;
  onBookmark?: () => void;
  onShare?: () => void;
  onShareEarn?: () => void;
  onReport?: () => void;
  onToggleComments?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [comments, setComments] = useState<CommentView[] | null>(null);
  const [heartBurst, setHeartBurst] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const outletRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef(0);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastBurstRef = useRef(0);
  const isPro = usePro();
  const isAuthorPro = isPro && me?.id === pv.author?.id;
  const [aiUsesToday, setAiUsesToday] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      const key = `teklrn-ai-uses-${dayKey(new Date())}`;
      const raw = localStorage.getItem(key);
      return raw ? parseInt(raw, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [pollVote, setPollVote] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(`teklrn-poll-${pv.id}`);
      return raw ? parseInt(raw, 10) : null;
    } catch {
      return null;
    }
  });
  const [pollCounts, setPollCounts] = useState<number[]>(() => {
    if (typeof window === "undefined") return [0, 0, 0];
    try {
      const raw = localStorage.getItem(`teklrn-poll-counts-${pv.id}`);
      return raw ? JSON.parse(raw) : [0, 0, 0];
    } catch {
      return [0, 0, 0];
    }
  });
  const [pollExpanded, setPollExpanded] = useState<boolean>(() => pollVote !== null);
  const [pollDismissed, setPollDismissed] = useState<boolean>(() => {
    try { return localStorage.getItem(`teklrn-poll-dismissed-${pv.id}`) === "1"; } catch { return false; }
  });
  const [reactedComments, setReactedComments] = useState<Set<string>>(() => new Set());
  const [postReactions, setPostReactions] = useState<Record<string, number>>({});
  const router = useRouter();
  const [showTipModal, setShowTipModal] = useState(false);

  // Creator Profile Hover Card — Cycle 22
  const [hoverAuthor, setHoverAuthor] = useState<{ id: string; x: number; y: number; name: string; handle: string; xp: number; streak: number; isPro: boolean; topics: string | null } | null>(null);
  const [shareCardOpen, setShareCardOpen] = useState(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);

  function triggerLikeBurst() {
    const now = Date.now();
    if (now - lastBurstRef.current < 500) return;
    lastBurstRef.current = now;
    if (!pv.liked) onLike();
    setHeartBurst(true);
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    burstTimerRef.current = setTimeout(() => setHeartBurst(false), 720);
  }

  function onMediaTouchEnd() {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      triggerLikeBurst();
    } else {
      lastTapRef.current = now;
    }
  }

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

  async function openCheckout() {
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plan: "pro" }),
      });
      const json = await res.json().catch(() => ({}));
      if (json.url) window.location.href = json.url;
    } catch {
      /* checkout unavailable — Stripe not configured */
    }
  }

  function incrementAiUse() {
    if (typeof window === "undefined") return;
    try {
      const key = `teklrn-ai-uses-${dayKey(new Date())}`;
      const next = (parseInt(localStorage.getItem(key) || "0", 10) || 0) + 1;
      localStorage.setItem(key, String(next));
      setAiUsesToday(next);
    } catch {}
  }

  function onAiChip() {
    incrementAiUse();
    if (aiUsesToday + 1 > 2 && !isPro) {
      openCheckout();
    }
  }

  function openTip() {
    setShowTipModal(true);
  }

  const persona = {
    name: pv.author?.name ?? "Unknown",
    handle: pv.author?.username ?? pv.author?.id?.slice(0, 6) ?? "",
    from: pv.author?.from_color ?? "#3b82f6",
    to: pv.author?.to_color ?? "#9b72f2",
    logo: pv.author?.logo,
    verified: pv.author?.verified ?? false,
  };

  const pollOptions = ((): string[] => {
    // Only auto-generate a poll for ~1 in 7 posts (high-debate topics) or when
    // the post explicitly carries a poll. Keeps the feed uncluttered.
    const explicit = (pv as { poll?: string[] }).poll;
    if (Array.isArray(explicit) && explicit.length > 0) return explicit;
    const topic = (pv.topic || "").toLowerCase();
    const isDebateTopic = topic.includes("ai") || topic.includes("tech") || topic.includes("space") || topic.includes("crypto") || topic.includes("dev") || topic.includes("code");
    if (!isDebateTopic) return [];
    // Frequency cap: ~1 per 7 posts based on id hash
    const id = String(pv.id ?? "");
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    if (Math.abs(h) % 7 !== 0) return [];
    if (topic.includes("ai") || topic.includes("tech")) return ["AGI by 2027", "2030+", "Never"];
    if (topic.includes("space")) return ["Moon 2026", "Mars first", "2030+"];
    if (topic.includes("dev") || topic.includes("code")) return ["Rust", "Go", "TypeScript"];
    if (topic.includes("crypto")) return ["Bullish", "Bearish", "Sideways"];
    return [];
  })();

  function onPollVote(idx: number) {
    if (pollVote !== null) return;
    const next = [...pollCounts];
    while (next.length < pollOptions.length) next.push(0);
    next[idx] += 1;
    setPollVote(idx);
    setPollCounts(next);
    try {
      localStorage.setItem(`teklrn-poll-${pv.id}`, String(idx));
      localStorage.setItem(`teklrn-poll-counts-${pv.id}`, JSON.stringify(next));
    } catch {}
  }

  // Text-only posts render without media. A video player is only shown
  // when the post carries its own video (pv.video).
  return (
    <article className="px-4 py-3 border-b border-white/10 hover:bg-white/[0.03] transition-colors cv-auto">
      {/* Outlet label for brand posts */}
      {pv.author?.verified && outletRef && (
        <div className="flex justify-end mb-1" ref={outletRef}>
          <span className="pointer-events-none absolute top-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
            {pv.author.name === "Tesla" ? "TESLA" : pv.author.name === "Microsoft" ? "MICROSOFT" : pv.author.name === "AP" ? "AP NEWS" : pv.author.name === "BBC" ? "BBC" : pv.author.name === "NASA" ? "NASA" : pv.author.name === "The Verge" ? "THE VERGE" : "BRAND"}
          </span>
        </div>
      )}
      <div
        className="flex gap-3 relative"
        onMouseEnter={(e) => setHoverAuthor({ id: pv.author?.id ?? "", x: e.clientX, y: e.clientY, name: persona.name, handle: persona.handle, xp: (pv.author as { xp?: number })?.xp ?? 2450, streak: (pv.author as { streak?: number })?.streak ?? 5, isPro: isAuthorPro, topics: pv.topic ?? null })}
        onMouseLeave={() => setHoverAuthor(null)}
      >
        {isAuthorPro ? (
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-0.5 rounded-full p-[2px] bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 rounded-full animate-[spin_3s_linear_infinite] mask-[radial-gradient(transparent_60%,#000_65%)] -moz-mask-[radial-gradient(transparent_60%,#000_65%)] -webkit-mask-[radial-gradient(transparent_60%,#000_65%)]" />
            <Avatar persona={persona} />
          </div>
        ) : (
          <Avatar persona={persona} />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1.5 mb-0.5">
            <span className="font-semibold text-white truncate">{persona.name}</span>
            {isAuthorPro && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black text-[10px] font-bold shrink-0">
                PRO
              </span>
            )}
            {persona.verified && (
              <svg className="h-3 w-3 fill-white shrink-0" viewBox="0 0 24 24"><path d="M12 2L1 21h22L12 2zm0 2l4.25 6h-13.5l4.25-6zm2.95 14.375l-2.75-6.5-2.75 6.5z" /></svg>
            )}
            <span className="text-gray-500 shrink-0 text-xs">·</span>
            <span className="text-gray-500 text-xs shrink-0">{ago(pv.created)}</span>
            {trending && (
              <span className="shrink-0 rounded-full bg-orange-500/15 text-orange-400 text-[10px] font-bold px-1.5 py-px">
                🔥 Trending
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-sm mb-2">
            <span className="font-medium text-gray-400 truncate">@{persona.handle}</span>
            {me?.id !== pv.author?.id && (
              <button
                onClick={onFollow}
                className={`ml-auto text-xs font-semibold rounded-full px-2.5 py-0.5 border transition-colors ${
                  following ? "border-white/20 text-gray-400" : "border-brand-blue text-brand-blue hover:bg-brand-blue/10"
                }`}
              >
                {following ? "Following" : "Follow"}
              </button>
            )}
          </div>

          <p className="mt-0.5 text-[15px] leading-relaxed text-gray-200 break-words">
            {pv.body.split(/(\s#\w+\b)/).map((part, i) => {
              const isTag = part.startsWith("#") && part.length > 1;
              const tag = isTag ? part.slice(1) : "";
              if (isTag && onHashtagClick) {
                return (
                  <span key={i} className="text-brand-blue cursor-pointer hover:underline" onClick={() => onHashtagClick(tag)}>
                    #{tag}
                  </span>
                );
              }
              return <span key={i}>{part}</span>;
            })}
          </p>

           {/* Hot-Take Poll — compact, collapsible */}
           {pollOptions.length > 0 && !pollDismissed && (
             pollExpanded || pollVote !== null ? (
             <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3">
               <div className="flex items-center justify-between mb-2">
                 <div className="text-xs font-bold text-white">🔥 Hot Take Poll</div>
                 <button
                   onClick={() => { setPollDismissed(true); try { localStorage.setItem(`teklrn-poll-dismissed-${pv.id}`, "1"); } catch {} }}
                   className="text-gray-500 hover:text-gray-300 text-xs px-1"
                   aria-label="Dismiss poll"
                 >×</button>
               </div>
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => {
                  const total = pollCounts.reduce((a, b) => a + b, 0) || 1;
                  const pct = Math.round(((pollCounts[idx] || 0) / total) * 100);
                  const voted = pollVote !== null;
                  const isChosen = pollVote === idx;
                  return (
                    <button
                      key={opt}
                      onClick={() => onPollVote(idx)}
                      disabled={voted}
                      className={`w-full text-left relative overflow-hidden rounded-lg border px-3 py-2 text-xs font-medium transition-all active:scale-[0.98] ${
                        voted
                          ? isChosen
                            ? "border-brand-blue bg-brand-blue/20 text-white"
                            : "border-white/10 bg-white/5 text-gray-300"
                          : "border-white/10 bg-white/5 text-gray-200 hover:border-white/25 hover:bg-white/10"
                      }`}
                    >
                      {voted && (
                        <div
                          className="absolute inset-y-0 left-0 bg-brand-blue/20 transition-all duration-700 ease-out"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between">
                        <span>{opt}</span>
                        {voted && <span className="text-[10px] font-bold text-gray-400">{pct}%</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
              {pollVote !== null && (
                <div className="mt-2 flex items-center justify-between text-[10px] text-gray-500">
                  <span>{pollCounts.reduce((a, b) => a + b, 0)} votes</span>
                  {!isPro && (
                    <button onClick={() => setShowInsights(true)} className="text-amber-400 hover:text-amber-300 font-bold">
                      See what Pro analysts voted 🔒
                    </button>
                  )}
                </div>
              )}
            </div>
             ) : (
               <button
                 onClick={() => setPollExpanded(true)}
                 className="mt-3 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-gray-300 hover:bg-white/10"
               >
                 📊 Hot Take: {pollOptions[0]} · {pollCounts.reduce((a, b) => a + b, 0)} votes ▾
                 </button>
              )
            )}
            {!isPro && aiUsesToday >= 2 && (
            <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 text-2xl">💎</div>
                <div>
                  <div className="text-xs font-bold text-white mb-1">Teklrn AI Pro</div>
                  <div className="text-xs text-gray-400 mb-2">
                    You&apos;ve used your 2 free AI actions today. Upgrade to Pro for unlimited Summarize &amp; Draft Reply.
                  </div>
                  <button
                    onClick={openCheckout}
                    className="w-full rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black text-xs font-bold py-1.5 hover:opacity-90 transition-opacity"
                  >
                    Upgrade to Pro — $10/mo
                  </button>
                </div>
              </div>
            </div>
          )}
          {!isPro && aiUsesToday < 2 && (
            <div className="mt-2 flex gap-2">
              <button
                onClick={onAiChip}
                className="flex-1 flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-gray-300 hover:bg-white/10 hover:text-white transition-colors sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <span>✨</span> Summarize
              </button>
              <button
                onClick={onAiChip}
                className="flex-1 flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-gray-300 hover:bg-white/10 hover:text-white transition-colors sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <span>💬</span> Draft Reply
              </button>
              <span className="text-xs text-gray-600">{aiUsesToday}/2 free today</span>
            </div>
          )}
          {isPro && (
            <div className="mt-2 flex gap-2">
              <button
                onClick={onAiChip}
                className="flex-1 flex items-center gap-1.5 rounded-full bg-brand-blue px-2 py-1 text-[10px] text-white font-semibold hover:bg-brand-blueDark transition-colors sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <span>✨</span> Summarize
              </button>
              <button
                onClick={onAiChip}
                className="flex-1 flex items-center gap-1.5 rounded-full bg-brand-blue px-2 py-1 text-[10px] text-white font-semibold hover:bg-brand-blueDark transition-colors sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <span>💬</span> Draft Reply
              </button>
            </div>
          )}
          <div
            className="relative"
            onDoubleClick={triggerLikeBurst}
            onTouchEnd={onMediaTouchEnd}
          >
            {pv.video ? (
              <MediaPlayer src={pv.video} className="mt-3" />
            ) : (
              <Carousel images={pv.media ?? []} topic={pv.topic} className="mt-3" />
            )}
            {heartBurst && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <svg className="heart-pop h-24 w-24 fill-amber-400 drop-shadow-[0_4px_16px_rgba(245,158,11,0.6)]" viewBox="0 0 24 24">
                  <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />
                </svg>
              </div>
            )}
          </div>

          {/* Cycle 41: decluttered primary action row */}
          <div className="flex items-center justify-between mt-3 gap-1">
            <div className="flex items-center gap-1">
              <button
                onClick={() => { toggleComments(); onToggleComments?.(); }}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors ${pv.commentCount > 0 ? "bg-brand-blue/10 text-brand-blue" : "hover:bg-white/5 hover:text-white"}`}
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M21 15a4 4 0 01-4 4H7l-4 3V7a4 4 0 014-4h10a4 4 0 014 4v8z" /></svg>
                <span className="text-[10px] font-semibold">{pv.commentCount}</span>
              </button>
              <button
                onClick={onLike}
                aria-label={pv.liked ? "Unlike" : "Like"}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-all active:scale-125 ${pv.liked ? "bg-amber-500 text-white xp-glow" : "hover:bg-white/5 hover:text-white"}`}
              >
                <svg className={`h-4 w-4 transition-transform ${pv.liked ? "scale-110" : ""}`} viewBox="0 0 24 24" fill={pv.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" /></svg>
                <span className="text-[10px] font-semibold">{pv.likeCount}</span>
              </button>
              <button
                onClick={onBookmark}
                aria-label={bookmarked ? "Remove bookmark" : "Bookmark"}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-all active:scale-110 ${bookmarked ? "bg-brand-blue/10 text-brand-blue" : "hover:bg-white/5 hover:text-white"}`}
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill={bookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" /></svg>
              </button>
              <button onClick={onShare} aria-label="Share" className="rounded-full px-2.5 py-1 hover:bg-white/5 transition-colors">
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-0.482-0.114-0.938-0.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.368-2.684m0 0a3 3 0 11-5.368 2.684zm0 9.316a3 3 0 105.368 2.684z" /></svg>
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={openTip} aria-label="Tip creator" className="rounded-full px-2.5 py-1 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 hover:text-amber-300 border border-amber-500/30 transition-colors">
                <span className="text-[10px] font-bold">💸 Tip</span>
              </button>
               <button
                 onClick={() => { setMoreDrawerOpen(true); }}
                 className="rounded-full p-1 hover:bg-white/5 transition-colors"
               >
                 <span className="text-[10px] leading-none">•••</span>
               </button>
            </div>
          </div>
          {/* Cycle 38: emoji reactions — small secondary row */}
          <div className="flex items-center gap-1 mt-2">
            {["👍", "❤️", "😂", "🔥"].map((emoji) => (
              <button
                key={emoji}
                onClick={() => {
                  setPostReactions((prev) => ({ ...prev, [emoji]: (prev[emoji] ?? 0) + 1 }));
                }}
                className={`rounded-full px-2 py-0.5 transition-colors text-[10px] ${postReactions[emoji] ? "bg-brand-blue/20 text-brand-blue" : "bg-white/5 hover:bg-white/10"}`}
              >
                {emoji} <span className="text-[10px] text-gray-500 ml-0.5">{postReactions[emoji]}</span>
              </button>
            ))}
          </div>
          {onReport && (
            <button onClick={onReport} aria-label="Report post" className="mt-1.5 text-[10px] text-red-500/70 hover:text-red-400 hover:underline">
              🚩 Report post
            </button>
          )}

          {open && (
            <div className="mt-3 border-t border-white/10 pt-3 space-y-3">
              {comments === null ? (
                <p className="text-gray-500 text-sm">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="text-gray-500 text-sm">No comments yet. Start the discussion.</p>
              ) : (
                <>
                  {comments.length > 0 && (
                    <div className="rounded-xl bg-brand-blue/10 border border-brand-blue/20 p-2 mb-2">
                      <div className="flex items-center gap-1.5 text-[10px] text-brand-blue font-bold mb-1">
                        💬 Top take by @{comments[0].author.username ?? comments[0].author.id?.slice(0, 6)} · {comments.length} replies
                      </div>
                      <p className="text-xs text-gray-200 line-clamp-2">{comments[0].body}</p>
                      <button
                        onClick={toggleComments}
                        className="mt-1 text-[10px] font-bold text-brand-blue hover:text-brand-blue/70"
                      >
                        Join debate (+15 XP) →
                      </button>
                    </div>
                  )}
                  {comments.map((c) => {
                    const cp = { name: c.author.name, handle: c.author.username ?? c.author.id?.slice(0, 6) ?? "", from: c.author.from_color, to: c.author.to_color };
                    const isSupporter = typeof window !== "undefined" && c.author.id && localStorage.getItem(`teklrn-tipped-${c.author.id}`) === "1";
                    return (
                      <div key={c.id} className="flex gap-2">
                        <Avatar persona={cp} size={32} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-semibold text-white truncate">{c.author.name}</span>
                            {isSupporter && (
                              <span className="text-[10px] font-bold bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black rounded-full px-1.5 py-px">Supporter</span>
                            )}
                            <span className="text-gray-500 truncate text-xs">@{cp.handle}</span>
                          </div>
                          <p className="text-sm text-gray-300 break-words">{c.body}</p>
                          <div className="flex gap-1 mt-1">
                            {["👍", "❤️", "😂", "🔥"].map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => {
                                  const key = `${c.id}-${emoji}`;
                                  setReactedComments((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(key)) next.delete(key);
                                    else next.add(key);
                                    return next;
                                  });
                                }}
                                className={`rounded-full text-sm px-2 py-0.5 transition-colors ${reactedComments.has(`${c.id}-${emoji}`) ? "bg-brand-blue/20" : "bg-white/5 hover:bg-white/10"}`}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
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
                {!isPro && (
                  <button
                    type="button"
                    className="ml-1 rounded-full border border-white/15 bg-white/5 px-2 py-1.5 text-[10px] text-amber-400 font-bold hover:border-amber-500 transition-colors"
                    title="Highlight your reply ($2 or free with Pro)"
                  >
                    ✨ Highlight
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
      {showInsights && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setShowInsights(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md rounded-2xl bg-gray-900 border border-white/10 p-6 shadow-2xl text-white" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowInsights(false)} className="absolute top-4 right-4 p-2 rounded-lg hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <h3 className="text-lg font-bold mb-4">📊 Post Insights</h3>
            <div className="space-y-4">
              <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                <div className="text-2xl font-bold text-brand-blue">{(pv.likeCount || 0) * 3 + (pv.repostCount || 0) * 5 + (pv.commentCount || 0) * 8}</div>
                <div className="text-xs text-gray-400 mt-1">Total Impressions</div>
              </div>
              {isPro ? (
                <>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                    <div className="flex justify-between text-xs text-gray-400 mb-2">
                      <span>Audience Breakdown</span>
                      <span>Developers · Designers · PMs</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-xs">Developers</span>
                        <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-brand-blue rounded-full" style={{ width: "68%" }} />
                        </div>
                        <span className="w-12 text-right text-xs">68%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-xs">Designers</span>
                        <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-cyan-400 rounded-full" style={{ width: "22%" }} />
                        </div>
                        <span className="w-12 text-right text-xs">22%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-xs">PMs</span>
                        <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-amber-400 rounded-full" style={{ width: "10%" }} />
                        </div>
                        <span className="w-12 text-right text-xs">10%</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                      <div className="text-2xl font-bold text-cyan-400">142</div>
                      <div className="text-xs text-gray-400 mt-1">Link Clicks</div>
                    </div>
                    <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                      <div className="text-2xl font-bold text-amber-400">8.7</div>
                      <div className="text-xs text-gray-400 mt-1">Virality Score /10</div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="relative">
                  <div className="blur-sm select-none pointer-events-none">
                    <div className="flex justify-between text-sm text-gray-500">
                      <span>Audience Demographics</span>
                      <span className="text-white font-medium">██████ Locked</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-500 mt-2">
                      <span>Link CTR</span>
                      <span className="text-white font-medium">██% Locked</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-500 mt-2">
                      <span>Virality Score</span>
                      <span className="text-white font-medium">█.█ /10 Locked</span>
                    </div>
                  </div>
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/70 backdrop-blur-sm rounded-xl">
                    <div className="text-3xl mb-2">🔒</div>
                    <p className="text-sm font-semibold text-white text-center px-4 mb-2">
                      Unlock Full Post Analytics
                    </p>
                    <p className="text-xs text-gray-400 text-center px-4 mb-4">
                      Upgrade to Teklrn Social Pro — $10/mo
                    </p>
                    <div className="flex items-center justify-center gap-2 mb-4">
                      <span className="text-xs text-gray-400">Annual — $96/yr (Save 20%)</span>
                    </div>
                    <button
                      onClick={openCheckout}
                      className="w-full rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black font-bold text-sm py-2.5 hover:opacity-90 transition-opacity shadow-[0_0_20px_rgba(251,191,36,0.4)]"
                    >
                      Unlock Pro Analytics
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
          {showTipModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setShowTipModal(false)}>
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
              <div className="relative w-full max-w-xs rounded-2xl bg-gray-900 border border-white/10 p-6 shadow-2xl text-white" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setShowTipModal(false)} className="absolute top-4 right-4 p-2 rounded-lg hover:bg-white/10">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
                <h3 className="text-lg font-bold mb-1">💸 Tip {pv.author?.name ?? "Creator"}</h3>
                <p className="text-xs text-gray-400 mb-4">Support your favorite creators. 88% goes directly to them.</p>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {[
                    { amt: 2, label: "☕", sub: "Coffee" },
                    { amt: 5, label: "⚡", sub: "Boost" },
                    { amt: 10, label: "🚀", sub: "Rocket" },
                  ].map(({ amt, label, sub }) => (
                    <button
                      key={amt}
                      onClick={() => setShowTipModal(false)}
                      className="flex flex-col items-center gap-1 rounded-xl bg-gradient-to-br from-amber-400/20 to-brand-blue/20 border border-white/15 py-3 text-white hover:opacity-90 transition-opacity"
                    >
                      <span className="text-xl">{label}</span>
                      <span className="text-sm font-bold">${amt}</span>
                      <span className="text-[10px] text-gray-400">{sub}</span>
                    </button>
                  ))}
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-2 text-[10px] text-gray-400 text-center">
                  Platform fee 12% · 88% to creator
                </div>
              </div>
            </div>
          )}
          {hoverAuthor && (
            <div
              className="fixed z-[10001] rounded-xl bg-gray-900 border border-white/10 p-3 shadow-2xl text-white min-w-[220px]"
              style={{ left: hoverAuthor.x + 16, top: hoverAuthor.y - 10 }}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 flex items-center justify-center text-xs font-bold overflow-hidden border border-white/20">
                  {hoverAuthor.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{hoverAuthor.name}</div>
                  <div className="text-[10px] text-gray-400 truncate">@{hoverAuthor.handle}</div>
                </div>
                {hoverAuthor.isPro && (
                  <span className="rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black text-[9px] font-bold px-1.5 py-0.5 shrink-0">PRO</span>
                )}
              </div>
              {hoverAuthor.topics && (
                <div className="flex flex-wrap gap-1 mb-2">
                  <span className="rounded-full bg-brand-blue/15 text-brand-blue text-[9px] font-bold px-1.5 py-0.5">#{hoverAuthor.topics.slice(0, 12)}</span>
                </div>
              )}
              <div className="flex flex-wrap gap-1 mb-1">
                <span className="rounded-full bg-orange-500/20 text-orange-300 text-[10px] font-bold px-2 py-0.5 border border-orange-500/30 flex items-center gap-1">
                  <span className="flame-pulse">🔥</span>{hoverAuthor.streak}-day streak
                </span>
                <span className="rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold px-2 py-0.5 border border-amber-500/30">⭐ {hoverAuthor.xp.toLocaleString()} XP</span>
                {hoverAuthor.isPro && (
                  <span className="rounded-full bg-gradient-to-r from-brand-blue via-pro-violet to-brand-blue text-black text-[10px] font-bold px-2 py-0.5 shrink-0">⭐ Pro</span>
                )}
              </div>
              {hoverAuthor.topics && (
                <div className="flex flex-wrap gap-1 mb-2">
                  <span className="rounded-full bg-brand-blue/15 text-brand-blue text-[9px] font-bold px-1.5 py-0.5">#{hoverAuthor.topics.slice(0, 12)}</span>
                </div>
              )}
              <div className="text-[10px] text-gray-500 mb-2">Posts 24 · Follows 89</div>
              <button
                onClick={(e) => { e.stopPropagation(); onFollow(); }}
                className="w-full rounded-full border border-brand-blue/40 bg-brand-blue/10 px-2 py-1 text-xs text-brand-blue font-semibold hover:bg-brand-blue/20 transition-colors"
              >
                Follow · +10 XP
              </button>
            </div>
          )}
      {shareCardOpen && (
        <div className="fixed inset-0 z-[10002] bg-black/80 flex items-center justify-center p-4" onClick={() => setShareCardOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-gray-900 border border-white/10 p-4 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="text-sm font-bold mb-2">📸 Share Card — Cycle 32</div>
            <div className="rounded-xl overflow-hidden border border-white/10 bg-gradient-to-br from-brand-blue/20 to-purple-500/20 p-4 mb-3">
              <div className="text-[10px] text-gray-400 mb-1">@{me.name} · {me.username ?? "user"}</div>
              <p className="text-sm font-semibold line-clamp-4">{pv.body.slice(0, 220)}</p>
              {pv.topic && <div className="mt-2 text-[10px] text-brand-blue font-bold">#{pv.topic.slice(0, 20)}</div>}
              <div className="mt-3 text-[10px] text-gray-500">Powered by Teklrn Social · teklrn.com/social</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  try {
                    const card = document.getElementById(`sc-${pv.id}`);
                    if (!card) return;
                    const canvas = document.createElement("canvas");
                    canvas.width = 800; canvas.height = 1000;
                    const ctx2 = canvas.getContext("2d");
                    if (!ctx2) return;
                    ctx2.fillStyle = "#0b0b0d"; ctx2.fillRect(0, 0, 800, 1000);
                    ctx2.fillStyle = "#fff"; ctx2.font = "bold 40px sans-serif";
                    ctx2.fillText(me.name.toUpperCase(), 40, 80);
                    ctx2.fillStyle = "#9ca3af"; ctx2.font = "20px sans-serif";
                    ctx2.fillText(`@${me.username ?? "user"}`, 40, 115);
                    ctx2.fillStyle = "#e5e7eb"; ctx2.font = "28px sans-serif";
                    const words = pv.body.split(" ").slice(0, 22);
                    ctx2.fillText(words.join(" "), 40, 180);
                    ctx2.fillStyle = "#3b82f6"; ctx2.fillText(`#${pv.topic ? pv.topic.slice(0, 24) : "teklrn"}`, 40, 960);
                    ctx2.fillStyle = "#6b7280"; ctx2.font = "16px sans-serif";
                    ctx2.fillText("teklrn.com/social", 40, 1000);
                    canvas.toBlob((b) => { if (b) { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "teklrn-share-card.png"; a.click(); } }, "image/png");
                  } catch { /* noop */ }
                }}
                className="flex-1 rounded-full bg-brand-blue text-white text-sm font-bold py-2 hover:bg-brand-blueDark transition-colors"
              >
                ⬇ Download
              </button>
              <button
                onClick={() => { setShareCardOpen(false); router.push(`/social/post/${pv.id}`); }}
                className="flex-1 rounded-full bg-white/10 text-white text-sm font-bold py-2 hover:bg-white/20 transition-colors"
              >
                Share Link
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Cycle 41: More drawer — Repost, Insights, Share Card, Share & Earn */}
      {moreDrawerOpen && (
        <div className="fixed inset-0 z-[10002] bg-black/70 flex items-center justify-center p-4" onClick={() => setMoreDrawerOpen(false)}>
          <div className="relative w-full max-w-md rounded-2xl bg-gray-900 border border-white/10 p-4 shadow-2xl text-white" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setMoreDrawerOpen(false)} className="absolute top-3 right-3 p-2 rounded-full hover:bg-white/10 text-gray-400 hover:text-white">
              <span className="text-sm">✕</span>
            </button>
            <h3 className="text-sm font-bold mb-4">More actions</h3>
            <div className="space-y-2">
              <button
                onClick={() => { setMoreDrawerOpen(false); onRepost?.(); }}
                className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-left hover:bg-white/5 transition-colors"
              >
                <span className="text-lg">🔄</span>
                <span className="flex-1">Repost</span>
                <span className="text-[10px] text-gray-500">{pv.repostCount ?? 0}</span>
              </button>
              <button
                onClick={() => { setMoreDrawerOpen(false); setShowInsights(true); }}
                className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-left hover:bg-white/5 transition-colors"
              >
                <span className="text-lg">📊</span>
                <span className="flex-1">Post Insights</span>
                {!isPro && <span className="ml-auto text-[10px] text-amber-400">Pro</span>}
              </button>
              <button
                onClick={() => { setMoreDrawerOpen(false); setShareCardOpen(true); }}
                className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-left hover:bg-white/5 transition-colors"
              >
                <span className="text-lg">📸</span>
                <span className="flex-1">Share Image Card</span>
              </button>
              {onShareEarn && (
                <button
                  onClick={() => { setMoreDrawerOpen(false); onShareEarn?.(); }}
                  className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-left hover:bg-white/5 transition-colors"
                >
                  <span className="text-lg">🔗</span>
                  <span className="flex-1">Share &amp; Earn +50 XP</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
