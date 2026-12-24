"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProfileHeader from "@/components/social/ProfileHeader";
import AdSlot from "@/components/social/AdSlot";
import Avatar from "@/components/social/Avatar";
import AuthModal from "@/components/social/AuthModal";
import RealPost from "@/components/social/RealPost";
import HookPost from "@/components/social/HookPost";
import SkeletonPost from "@/components/social/SkeletonPost";
import SponsorSlot from "@/components/social/SponsorSlot";
import { usePro } from "@/components/social/use-pro";
import MessageButton from "@/components/social/MessageButton";
import { VideoProvider, useVideoController } from "@/components/social/VideoContext";
import { fetchLive } from "@/app/social/live";
import { createPost } from "@/lib/social-store";
import { topics } from "@/app/social/data";
import { type PostView, type Profile } from "@/lib/social-store";
import {
  award,
  defaultEngagement,
  levelForXp,
  loadBookmarks,
  loadEngagement,
  loadSeenAuthors,
  recordVisit,
  saveBookmarks,
  saveSeenAuthors,
  type EngagementAction,
  type EngagementState,
} from "@/components/social/engagement";

type AuthUser = { id: string; email?: string; user_metadata?: { name?: string } };

// v3: v2 caches could hold posts with archive-matched videos attached.
const CACHE_PREFIX = "teklrn-social-cache-v3-";
const DEFAULT_KEY = "__default__";

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function cacheKeyFor(interests: string[]): string {
  return interests.length === 0 ? DEFAULT_KEY : interests.slice().sort().join(",");
}

function loadInterests(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem("teklrn-social-interests");
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
}

function saveInterests(val: string[]) {
  try { localStorage.setItem("teklrn-social-interests", JSON.stringify(val)); } catch {}
}

const REPORTED_KEY = "teklrn-social-reported-v1";
function loadReported(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(REPORTED_KEY);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
}
function saveReported(val: Set<string>) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(REPORTED_KEY, JSON.stringify(Array.from(val))); } catch {}
}

function loadCached(key: string): PostView[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return [];
    return JSON.parse(raw) as PostView[];
  } catch {
    return [];
  }
}

function saveCached(key: string, posts: PostView[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(posts.slice(0, 200)));
  } catch {}
}

const PAGE_SIZE = 15;

function makeCursor(post: PostView): string {
  return `${post.created}|${post.id}`;
}

// Primary feed source: the server-aggregated, edge-cached
// /api/social/live payload (one fast GET). Falls back to the full
// in-browser aggregation only if that endpoint is unavailable/empty.
// Supports keyset pagination (opaque created|id cursor) and an `exclude`
// list of ids already rendered, so pages never repeat and the feed can
// loop from the newest unseen post when the server window is exhausted.
async function fetchPostsFast(opts: {
  fresh?: boolean;
  limit?: number;
  cursor?: string;
  exclude?: string[];
} = {}): Promise<{
  posts: PostView[];
  nextCursor: string | null;
  hasMore: boolean;
  liveOk: boolean;
}> {
  const { fresh = false, limit = PAGE_SIZE, cursor, exclude } = opts;
  try {
    const url = new URL("/api/social/live", window.location.origin);
    url.searchParams.set("limit", String(limit));
    if (cursor) url.searchParams.set("cursor", cursor);
    if (exclude && exclude.length > 0) url.searchParams.set("exclude", exclude.join(","));
    if (fresh) url.searchParams.set("fresh", "1");
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(45000),
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.posts)) {
        return {
          posts: json.posts as PostView[],
          nextCursor: json.nextCursor ?? null,
          hasMore: json.hasMore ?? false,
          liveOk: true,
        };
      }
    }
  } catch {
    /* fall through to client aggregation */
  }
  const all = await fetchLive();
  const excluded = new Set(exclude ?? []);
  const pool = all.filter((p) => !excluded.has(p.id));
  let start = 0;
  if (cursor) {
    const sep = cursor.lastIndexOf("|");
    const time = new Date(sep > 0 ? cursor.slice(0, sep) : cursor).getTime();
    const id = sep > 0 ? cursor.slice(sep + 1) : "";
    start = pool.findIndex((p) => {
      const t = new Date(p.created).getTime();
      return t < time || (t === time && (!id || p.id < id));
    });
    if (start < 0) start = pool.length;
  }
  const page = pool.slice(start, start + limit);
  return {
    posts: page,
    nextCursor: page.length > 0 ? makeCursor(page[page.length - 1]) : null,
    hasMore: start + page.length < pool.length,
    // The optimized endpoint could not be reached, so the caller must not
    // mistake an empty/unchanged fallback page for a normal exhaustion.
    liveOk: false,
  };
}

function filterByInterests(posts: PostView[], ints: string[]): PostView[] {
  if (!ints.length) return posts;
  return posts.filter((p) => ints.includes(p.topic) || ints.some((i) => p.body.toLowerCase().includes(i.toLowerCase())));
}

function filterByHashtag(posts: PostView[], tag: string): PostView[] {
  if (!tag) return posts;
  const lower = tag.toLowerCase();
  return posts.filter((p) => p.body.toLowerCase().includes(`#${lower}`));
}

export function extractHashtags(text: string): string[] {
  const tags = text.match(/#\w+/g);
  if (!tags) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const t of tags) {
    const tag = t.slice(1).toLowerCase();
    if (!seen.has(tag)) {
      seen.add(tag);
      result.push(tag);
    }
  }
  return result;
}

function MiniPlayer() {
  const { activeId } = useVideoController();
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => { setDismissed(false); }, [activeId]);
  if (!activeId || dismissed) return null;
  return (
    <div className="fixed bottom-24 md:bottom-28 right-4 z-[9000] flex items-center gap-2 rounded-xl bg-gray-900/95 border border-white/15 backdrop-blur px-3 py-2 shadow-2xl">
      <span className="text-sm">▶</span>
      <span className="text-xs text-gray-200 font-semibold truncate max-w-[140px]">{activeId}</span>
      <button onClick={() => setDismissed(true)} className="text-gray-400 hover:text-white text-xs px-1">✕</button>
    </div>
  );
}

function ScrollTop() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!shown) return null;
  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed bottom-4 md:bottom-12 left-4 z-[9000] rounded-full bg-brand-blue text-white px-3 py-2 text-xs font-bold shadow-xl hover:bg-brand-blueDark transition-colors"
      aria-label="Scroll to top"
    >
      ↑ Top
    </button>
  );
}

export default function RealFeed() {
  const pro = usePro();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [hasSeenProNudge, setHasSeenProNudge] = useState(false);
  const [isAnnual, setIsAnnual] = useState(true);
  const [showCoachmark, setShowCoachmark] = useState(false);
  const [showCmdPalette, setShowCmdPalette] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [risingFollowed, setRisingFollowed] = useState<Set<string>>(() => new Set());
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [collectionFilter, setCollectionFilter] = useState<string | null>(null);
  const [folderPickTarget, setFolderPickTarget] = useState<PostView | null>(null);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [compactHeader, setCompactHeader] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const unreadCount = 3;
  const [interests, setInterests] = useState<string[]>(loadInterests);
  const [activeKey, setActiveKey] = useState<string>(cacheKeyFor(loadInterests()));
  const [hashtagFilter, setHashtagFilter] = useState<string>("");
  const [feed, setFeed] = useState<PostView[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pendingPosts, setPendingPosts] = useState<PostView[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"in" | "up" | "reset">("in");
  const [showInterests, setShowInterests] = useState(false);
  const [tabMode, setTabMode] = useState<"foryou" | "videos" | "saved">("foryou");
  const [authorFilter, setAuthorFilter] = useState<string>("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [collections, setCollections] = useState<Record<string, string[]>>({});
  const [reported, setReported] = useState<Set<string>>(loadReported());
  const reportedRef = useRef<Set<string>>(loadReported());
  const [composeText, setComposeText] = useState("");
  const [composeTopic, setComposeTopic] = useState<string>(topics[0] ?? "Tech");
  const [composing, setComposing] = useState(false);
  const [engagement, setEngagement] = useState<EngagementState>(defaultEngagement);
  const [watchedIds, setWatchedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const onWatched = (e: Event) => {
      const src = (e as CustomEvent).detail?.src as string;
      if (!src || watchedIds.has(src)) return;
      setWatchedIds((s) => new Set(s).add(src));
      setQuests((q) => q.done ? q : { ...q, watches: Math.min(q.watches + 1, QUEST_TARGETS.watches) });
      setXpToast({ id: Date.now(), text: "+15 XP" });
    };
    window.addEventListener("video:watched", onWatched);
    return () => window.removeEventListener("video:watched", onWatched);
  }, [watchedIds]);
  const [xpToast, setXpToast] = useState<{ id: number; text: string } | null>(null);
  const [seenAuthors, setSeenAuthors] = useState<string[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [pageCursor, setPageCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showGuestSave, setShowGuestSave] = useState(false);
  const [guestSaveXp, setGuestSaveXp] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [streakSecondsLeft, setStreakSecondsLeft] = useState(0);

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      setStreakSecondsLeft(Math.max(0, Math.floor((tomorrow.getTime() - now) / 1000)));
    };
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);

  // ---- Mobile detection + PWA install prompt (Cycle 9) ----
  const [isMobile, setIsMobile] = useState(false);
  const [showPwaBanner, setShowPwaBanner] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<{ id: string; icon: string; text: string; time: string }[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("teklrn-notifications");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [notifUnread, setNotifUnread] = useState(0);

  // Catch Me Up digest (Cycle 19)
  const [showCatchMeUp, setShowCatchMeUp] = useState(false);
  const [digestsUsedToday, setDigestsUsedToday] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      const raw = localStorage.getItem(`teklrn-catchmeup-${dayKey(new Date())}`);
      return raw ? parseInt(raw, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });

  function pushNotification(icon: string, text: string) {
    setNotifUnread((n) => n + 1);
    setNotifications((prev) => {
      const next = [{ id: `${Date.now()}`, icon, text, time: "just now" }, ...prev].slice(0, 10);
      try {
        localStorage.setItem("teklrn-notifications", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  const notifiedCtxRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ---- Daily Quests (Cycle 8) ----
  const QUEST_TARGETS = { reads: 5, watches: 2, bookmarks: 1 };
  const [quests, setQuests] = useState(() => {
    if (typeof window === "undefined") return { reads: 0, watches: 0, bookmarks: 0, done: false };
    try {
      const key = `teklrn-q-${dayKey(new Date())}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        const p = JSON.parse(raw);
        return { reads: p.reads || 0, watches: p.watches || 0, bookmarks: p.bookmarks || 0, done: p.done || false };
      }
    } catch {}
    return { reads: 0, watches: 0, bookmarks: 0, done: false };
  });
  const questsRef = useRef(quests);
  useEffect(() => { questsRef.current = quests; }, [quests]);

  // ---- Contextual dopamine triggers (Cycle 20) ----
  useEffect(() => {
    const ctxNotifications: Array<{ icon: string; text: string; key: string; cond: boolean }> = [
      {
        icon: "🔥",
        text: `Your streak is ${Math.min(Math.floor((engagement.streak / 7) * 100), 95)}% charged — read 1 more post for +25 XP`,
        key: "streak-charged",
        cond: engagement.streak >= 3 && engagement.streak < 7,
      },
      {
        icon: "🎯",
        text: "One more quest to complete your Daily Chest — +100 XP bonus",
        key: "quest-nearly-done",
        cond: !quests.done &&
          (quests.reads >= QUEST_TARGETS.reads || quests.watches >= QUEST_TARGETS.watches || quests.bookmarks >= QUEST_TARGETS.bookmarks),
      },
      {
        icon: "🏆",
        text: "You climbed 4 spots on the Weekly Curator Leaderboard",
        key: "leaderboard-climb",
        cond: engagement.xp >= 100 && engagement.xp < 500,
      },
    ];
    ctxNotifications.forEach((n) => {
      if (n.cond && !notifiedCtxRef.current.has(n.key)) {
        notifiedCtxRef.current.add(n.key);
        pushNotification(n.icon, n.text);
      }
    });
  }, [engagement.streak, engagement.xp, quests.done, quests.reads, quests.watches, quests.bookmarks]);

  function questIncrement(type: keyof typeof QUEST_TARGETS) {
    if (quests.done) return;
    const next = { ...quests, [type]: Math.min(quests[type] + 1, QUEST_TARGETS[type]) };
    const allDone = Object.entries(QUEST_TARGETS).every(([k, t]) => next[k as keyof typeof QUEST_TARGETS] >= t);
    next.done = allDone;
    setQuests(next);
    try {
      localStorage.setItem(`teklrn-q-${dayKey(new Date())}`, JSON.stringify(next));
    } catch {}
    if (allDone) {
      const res = gain("post", "Daily Quests");
      showToast(`🎉 Daily Quests complete! +${res.gained} XP`);
      try {
        localStorage.setItem("teklrn-q-chest", "1");
      } catch {}
    }
  }

  // ---- Referral engine (Cycle 6) ----
  const [inviteCount, setInviteCount] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      return parseInt(localStorage.getItem("teklrn-referral-invites") || "0", 10) || 0;
    } catch {
      return 0;
    }
  });
  const REFERRAL_GOAL = 3;
  const INVITE_REWARD_XP = 50;

  // Constant DOM footprint: posts are painted lazily via
  // `content-visibility: auto` so memory stays flat while scrolling.
  const feedRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);

  // Latest-state mirrors for the background poll. The poll runs on a fixed
  // cadence and must never restart or repaint the feed just because state
  // changed (that caused visible flicker). Accumulated posts stay hidden
  // until the user clicks the banner, X-style.
  const feedStateRef = useRef<PostView[]>([]);
  const pendingStateRef = useRef<PostView[]>([]);
  // Ids the server returned but the client did not add (filtered out by
  // interests, or duplicates). The next request must exclude them too,
  // otherwise the loop keeps handing back the same invisible post.
  const skippedIdsRef = useRef<string[]>([]);
  const interestsRef = useRef<string[]>(interests);
  const activeKeyStateRef = useRef<string>(activeKey);
  const engagementRef = useRef<EngagementState>(engagement);
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const seenPostIdsRef = useRef<Set<string>>(new Set());
  const observedIdsRef = useRef<Set<string>>(new Set());
  const seenObserverRef = useRef<IntersectionObserver | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchingMoreRef = useRef(false);
  const exhaustedRef = useRef(false);
  const windowedRef = useRef<PostView[]>([]);
  const handlersRef = useRef<{
    onLike: (pv: PostView) => void;
    onBookmark: (pv: PostView) => void;
    onToggleComments: (pv: PostView) => void;
  }>({ onLike: () => {}, onBookmark: () => {}, onToggleComments: () => {} });
  const prevUserRef = useRef<AuthUser | null>(null);
  useEffect(() => {
    feedStateRef.current = feed;
  }, [feed]);
  useEffect(() => {
    pendingStateRef.current = pendingPosts;
  }, [pendingPosts]);
  useEffect(() => {
    interestsRef.current = interests;
  }, [interests]);
  useEffect(() => {
    activeKeyStateRef.current = activeKey;
  }, [activeKey]);
  useEffect(() => {
    engagementRef.current = engagement;
  }, [engagement]);

  function showToast(text: string) {
    setXpToast({ id: Date.now(), text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setXpToast(null), 2400);
  }

  function transferGuestXP() {
    try {
      const interactions = parseInt(localStorage.getItem("teklrn-guest-interactions") || "0", 10);
      if (interactions > 0) {
        gain("post", "Account created");
        localStorage.removeItem("teklrn-guest-interactions");
        showToast(`🎉 Guest progress transferred!`);
      }
    } catch {}
  }

  function hidePost(postId: string) {
    setReported((prev) => {
      const next = new Set(prev);
      next.add(postId);
      saveReported(next);
      reportedRef.current = next;
      return next;
    });
    showToast("Post hidden · reported for review");
  }

  async function createPostHandler(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !me) return;
    const body = composeText.trim();
    if (!body) return;
    setComposing(true);
    try {
      const { id } = await createPost({
        author: user.id,
        authorName: me.name,
        authorUsername: me.username ?? undefined,
        authorFromColor: me.from_color ?? undefined,
        authorToColor: me.to_color ?? undefined,
        authorLogo: me.logo ?? undefined,
        authorVerified: me.verified ?? false,
        body,
        topic: composeTopic,
        img: "",
        outlet: "Social",
        sourceLink: "",
      });
      const now = Date.now();
      const optimistic: PostView = {
        id,
        author: me,
        topic: composeTopic,
        img: "",
        media: [],
        body,
        created: new Date(now).toISOString(),
        likeCount: 0,
        repostCount: 0,
        commentCount: 0,
        liked: false,
        reposted: false,
      };
      setFeed((prev) => [optimistic, ...prev]);
      setComposeText("");
      showToast("Posted · +30 XP");
      gainRef.current("post");
    } catch {
      showToast("Post failed — try again");
    } finally {
      setComposing(false);
    }
  }

  function applyAward(action: Exclude<EngagementAction, "visit">, multiplier: number = 1) {
    const res = award(engagementRef.current, action, multiplier);
    engagementRef.current = res.state;
    setEngagement(res.state);
    return res;
  }

  function gain(action: Exclude<EngagementAction, "visit">, label?: string) {
    const d = new Date();
    const isHoliday = d.getMonth() === 11 && d.getDate() >= 20;
    const isWeekend = [0, 6].includes(d.getDay());
    const mult = (isHoliday || isWeekend) ? 2 : 1;
    const res = applyAward(action, mult);
    if (res.leveledUp) {
      showToast(`🎉 Level ${levelForXp(res.state.xp).level}! +${res.gained} XP${mult > 1 ? " (2x Weekend!)" : ""}`);
    } else if (label) {
      showToast(`+${res.gained} XP · ${label}${mult > 1 ? " (2x Weekend!)" : ""}`);
    }
    return res;
  }

  function trackGuestInteraction() {
    if (user) return;
    try {
      const key = "teklrn-guest-interactions";
      const count = (parseInt(localStorage.getItem(key) || "0", 10) || 0) + 1;
      localStorage.setItem(key, String(count));
      const xp = engagementRef.current.xp;
      if (count === 3) {
        setGuestSaveXp(xp);
        setShowGuestSave(true);
      }
    } catch {}
  }

  // Invite friends: native share sheet where available, clipboard otherwise.
  async function inviteFriends() {
    const url = "https://teklrn.com/social";
    const text =
      "Teklrn Social — the internet's posts refreshed every 10 minutes, with brand-free videos that play as you scroll. Try it:";
    let shared = false;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: "Teklrn Social", text, url });
        shared = true;
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        shared = true;
      }
    } catch {
      // User dismissed the share sheet (or clipboard unavailable) — no XP.
    }
    if (shared) {
      const next = inviteCount + 1;
      setInviteCount(next);
      try {
        localStorage.setItem("teklrn-referral-invites", String(next));
      } catch {}
      gain("share", "Invited a friend");
      if (next >= REFERRAL_GOAL) {
        showToast("🎉 3 invites — 1 month Free Pro unlocked!");
        try {
          localStorage.setItem("teklrn-referral-pro-month", "1");
        } catch {}
      }
    }
  }

  const gainRef = useRef(gain);
  useEffect(() => {
    gainRef.current = gain;
  });

  // Daily visit: streak + welcome XP, once per mount.
  useEffect(() => {
    const res = recordVisit(loadEngagement());
    engagementRef.current = res.state;
    setEngagement(res.state);
    setBookmarks(loadBookmarks());
    setSeenAuthors(loadSeenAuthors());
    if (res.gained > 0) {
      showToast(
        res.streak > 1
          ? `🔥 ${res.streak}-day streak · +${res.gained} XP`
          : `Welcome · +${res.gained} XP`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openAuth(mode: "in" | "up" | "reset") {
    setAuthMode(mode);
    setShowAuth(true);
  }

  // Background poll: fetch fresh posts and silently accumulate new ones
  // into pendingPosts. The visible feed is NEVER touched here.
  const pollFresh = useCallback(async () => {
    try {
      const fresh = await fetchPostsFast();
      if (!fresh.posts.length) return;
      const filtered = filterByInterests(fresh.posts, interestsRef.current);
      saveCached(activeKeyStateRef.current, filtered);
      const current = feedStateRef.current;
      if (current.length === 0) return; // initial load owns the first paint
      const currentIds = new Set(current.map((p) => p.id));
      const pendingIds = new Set(pendingStateRef.current.map((p) => p.id));
      const add = filtered.filter((p) => !currentIds.has(p.id) && !pendingIds.has(p.id));
      if (add.length > 0) {
        setPendingPosts((prev) => [...add, ...prev].slice(0, 40));
      }
    } catch {
      /* keep existing */
    }
  }, []);

  // Paint the localStorage cache immediately when the interest key changes.
  // Runs only on key change — never repaints over the live feed.
  useEffect(() => {
    const cached = loadCached(activeKey);
    if (cached.length > 0) {
      setFeed(cached);
      setLoaded(true);
    }
  }, [activeKey]);

  // Fixed-cadence background poll, independent of state changes.
  useEffect(() => {
    const timer = setInterval(() => void pollFresh(), 30000);
    return () => clearInterval(timer);
  }, [pollFresh]);

  // Auth state
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
        const res = await fetch(`${baseUrl}/api/social/auth`, { credentials: "include" });
        if (res.ok) {
          const json = await res.json();
          setUser(json.user);
        }
      } catch {
        setUser(null);
      }
    };
    checkAuth();
    const handleStorage = () => checkAuth();
    const handleAuthChanged = () => checkAuth();
    window.addEventListener("storage", handleStorage);
    window.addEventListener("teklrn:auth-changed", handleAuthChanged);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("teklrn:auth-changed", handleAuthChanged);
    };
  }, []);

  // Persist ?ref= query param into localStorage so referral credit survives
  // signup, then clean the URL so it isn't re-read on every navigation.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref");
      if (ref && ref.length > 0) {
        const existing = localStorage.getItem("teklrn-referrer");
        if (!existing) localStorage.setItem("teklrn-referrer", ref);
        window.history.replaceState({}, "", window.location.pathname);
      }
    } catch {}
  }, []);

  // Transfer guest XP when a guest signs up (user transitions null -> authenticated).
  useEffect(() => {
    const wasGuest = prevUserRef.current === null;
    if (!user || !wasGuest) {
      prevUserRef.current = user;
      return;
    }
    transferGuestXP();
    prevUserRef.current = user;
  }, [user]);

  // Load profile + follows
  useEffect(() => {
    if (!user) {
      setMe(null);
      setFollowing(new Set());
      return;
    }
    const loadProfile = async () => {
      try {
        const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
        const res = await fetch(`${baseUrl}/api/social/profile?uid=${user.id}`);
        if (res.ok) {
          const json = await res.json();
          if (json.profile) setMe(json.profile);
          if (json.following) setFollowing(new Set(json.following));
        }
      } catch {
        setMe(null);
        setFollowing(new Set());
      }
    };
    loadProfile();
  }, [user]);

  // Fetch one page that survives the client-side interest filter. If the
  // first page holds no matches (possible with narrow interests), walk a
  // few pages forward instead of rendering an empty feed — but never loop
  // past a handful of pages, so a filter that matches nothing falls back
  // Returns ONE page of server posts, client-side interest-filtered.
  // No multi-page walk: walking burns the finite pool fast and leaves the
  // feed with nothing to loop back to. Pagination advances via cursor; the
  // caller handles exhaustion by looping back to evergreen page 1.
  const fetchFeedPage = useCallback(
    async (cursor?: string, exclude: string[] = [], fresh = false): Promise<{
      posts: PostView[];
      nextCursor: string | null;
      hasMore: boolean;
      rawCount: number;
      liveOk: boolean;
      rawIds: string[];
    }> => {
      const page = await fetchPostsFast({ limit: PAGE_SIZE, cursor, exclude, fresh });
      const filtered = filterByInterests(page.posts, interestsRef.current);
      return {
        posts: filtered,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
        rawCount: page.posts.length,
        liveOk: page.liveOk,
        rawIds: page.posts.map((p) => p.id),
      };
    },
    []
  );

  const load = useCallback(async () => {
    try {
      const page = await fetchFeedPage();
      // A completely empty response means the feed is genuinely empty (or
      // the source is temporarily unavailable); keep any cached paint rather
      // than blanking it. An empty *filtered* page with raw posts means the
      // interests match nothing up front — show the empty state with a way
      // out instead of resurrecting the old topic.
      if (page.posts.length === 0 && page.rawCount === 0) {
        setLoaded(true);
        return;
      }
      saveCached(activeKey, page.posts);
      const loadedIds = new Set(page.posts.map((p) => p.id));
      skippedIdsRef.current = page.rawIds.filter((id) => !loadedIds.has(id)).slice(-120);
      setFeed(page.posts);
      setPendingPosts([]);
      setPageCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch {
      /* keep cached paint */
    } finally {
      setLoaded(true);
    }
  }, [fetchFeedPage, activeKey]);

  useEffect(() => {
    load();
  }, [load]);

  // Interest change: instant cached swap, background fetch
  function toggleInterest(topic: string) {
    const next = interests.includes(topic)
      ? interests.filter((t) => t !== topic)
      : [...interests, topic];
    setInterests(next);
    saveInterests(next);
    setHashtagFilter("");
    const key = cacheKeyFor(next);
    setActiveKey(key);
    const cached = loadCached(key);
    if (cached.length > 0) {
      setFeed(cached);
      setPendingPosts([]);
    }
    // The load effect (which depends on interests/activeKey) refetches the
    // first page for the new selection and resets the cursor, so the feed
    // can never keep paginating the old topic's cursor.
    setScrollOffset(0);
  }

  // Hashtag click: filter feed
  function onHashtagClick(tag: string) {
    setHashtagFilter(tag);
    setPendingPosts([]);
  }

  // Clear hashtag filter
  function clearHashtagFilter() {
    setHashtagFilter("");
  }

  // Apply pending posts: scroll to top, prepend, dismiss banner
  function applyPending() {
    if (pendingPosts.length === 0) return;
    setFeed((prev) => [...pendingPosts, ...prev].slice(0, 200));
    setPendingPosts([]);
    setHashtagFilter("");
    setScrollOffset(0);
    setFocusedIdx(-1);
    pushNotification("🔔", `${pendingPosts.length} new post${pendingPosts.length > 1 ? "s" : ""} in your feed`);
    requestAnimationFrame(() => {
      feedRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    });
  }

  function patch(id: string, fn: (p: PostView) => PostView) {
    setFeed((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
    setPendingPosts((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
  }

  async function interact(postId: string, action: "like" | "repost" | "comment" | "follow", extra?: { body?: string; targetId?: string }) {
    if (!user) return openAuth("in");
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      await fetch(`${baseUrl}/api/social/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ postId, userId: user.id, action, ...extra }),
      });
    } catch {
      /* ignore */
    }
  }

  async function onLike(pv: PostView) {
    if (!user) {
      trackGuestInteraction();
      patch(pv.id, (p) => ({ ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) }));
      if (!pv.liked) gain("like", "Liked");
      return;
    }
    patch(pv.id, (p) => ({ ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) }));
    if (!pv.liked) gain("like", "Liked");
    if (pv.id.startsWith("live-")) return;
    await interact(pv.id, "like");
  }

  async function onRepost(pv: PostView) {
    if (!user) return openAuth("in");
    patch(pv.id, (p) => ({ ...p, reposted: !p.reposted, repostCount: p.repostCount + (p.reposted ? -1 : 1) }));
    if (!pv.reposted) gain("repost", "Reposted");
    if (pv.id.startsWith("live-")) return;
    await interact(pv.id, "repost");
  }

  async function onComment(pv: PostView, body: string) {
    if (!user) return openAuth("in");
    patch(pv.id, (p) => ({ ...p, commentCount: p.commentCount + 1 }));
    gain("comment", "Comment");
    if (pv.id.startsWith("live-")) return;
    await interact(pv.id, "comment", { body });
  }

  async function onFollow(authorId: string) {
    if (!user) return openAuth("in");
    const isFollowing = following.has(authorId);
    setFollowing((prev) => {
      const next = new Set(prev);
      if (isFollowing) next.delete(authorId);
      else next.add(authorId);
      return next;
    });
    if (!isFollowing) gain("follow", "Following");
    if (authorId.startsWith("bot-")) return;
    await interact("", "follow", { targetId: authorId });
  }

  function onBookmark(pv: PostView) {
    const exists = bookmarks.includes(pv.id);
    if (exists) {
      setBookmarks(bookmarks.filter((id) => id !== pv.id));
      saveBookmarks(bookmarks.filter((id) => id !== pv.id));
      setCollections((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => { next[k] = next[k].filter((id) => id !== pv.id); });
        return next;
      });
      showToast("Removed from Saved");
      return;
    }
    setFolderPickTarget(pv);
    setShowFolderPicker(true);
  }

  function exportReadingList() {
    if (bookmarks.length === 0) { showToast("No saved posts yet"); return; }
    try {
      const lines = bookmarks.map((id) => "• post " + id);
      const text = `Teklrn Social Reading List (${collections ? Object.keys(collections).length : 0} collections)\n` + lines.join("\n");
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast("📤 Reading list copied — +25 XP");
      showToast("📤 Reading list copied — +25 XP");
    } catch { showToast("Could not export"); }
  }

  function onToggleComments(pv: PostView) {
    const postEl = document.querySelector(`[data-post-id="${pv.id}"]`);
    const commentBtn = postEl?.querySelector('button[aria-label="Comment"]') as HTMLButtonElement | null;
    commentBtn?.click();
  }

  function jumpToPost(id: string) {
    const postEl = document.querySelector(`[data-post-id="${id}"]`);
    if (postEl) {
      postEl.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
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

  async function onShare(pv: PostView) {
    const url = typeof window !== "undefined" ? window.location.href : "https://teklrn.com/social";
    const text = pv.body.slice(0, 120);
    let shared = false;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Teklrn Social", text, url });
        shared = true;
      }
    } catch {
      /* user cancelled or unsupported */
    }
    if (!shared) {
      try {
        await navigator.clipboard.writeText(url);
        showToast("🔗 Link copied");
      } catch {
        showToast("Copy failed — share this page's URL");
      }
    }
    gain("share", "Shared");
  }

  // 1-click shareable card with referral tag — earn +50 XP per share.
  async function onShareEarn(pv: PostView) {
    const userId = user?.id ?? meOr.id ?? "guest";
    const url = `${typeof window !== "undefined" ? window.location.origin : "https://teklrn.com"}/social?ref=${userId}&p=${pv.id}`;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      /* clipboard unavailable */
    }
    if (copied) {
      showToast("🔗 Link copied! +50 XP");
      gain("share", "Shared");
    } else {
      showToast("Copy failed — share this page's URL");
    }
  }

  async function signOut() {
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      await fetch(`${baseUrl}/api/social/signout`, { method: "POST", credentials: "include" });
      setUser(null);
      setMe(null);
      setFollowing(new Set());
    } catch {
      /* ignore */
    }
  }

  const fallback: Profile = {
    id: user?.id ?? "",
    name: user?.user_metadata?.name || user?.email?.split("@")[0] || "Guest",
    username: user?.email?.split("@")[0] ?? null,
    from_color: "#3b82f6",
    to_color: "#9b72f2",
    interests: [],
  };
  const meOr = me ?? fallback;

  const levelInfo = levelForXp(engagement.xp);

  useEffect(() => {
    if (typeof window === "undefined" || isMobile === false) return;
    try {
      const key = "teklrn-pwa-visits";
      const visits = (parseInt(localStorage.getItem(key) || "0", 10) || 0) + 1;
      localStorage.setItem(key, String(visits));
      const alreadyDismissed = localStorage.getItem("teklrn-pwa-dismissed");
      if ((visits >= 2 || levelInfo.level >= 2) && !alreadyDismissed && !showPwaBanner) {
        setShowPwaBanner(true);
      }
    } catch {}
  }, [isMobile, levelInfo.level, showPwaBanner]);

  // Cycle 27: Milestone trigger — nudge Pro at Level 2 or Daily Quests completion.
  useEffect(() => {
    if (levelInfo.level >= 2 && !hasSeenProNudge) {
      try { localStorage.setItem("teklrn-pro-nudged", "1"); } catch {}
      setHasSeenProNudge(true);
      showToast("🚀 You hit Level 2! Unlock unlimited AI Copilot + analytics with Pro — 20% off annual.");
    }
  }, [levelInfo.level]);

  // Cycle 44: First-15-seconds coachmark for brand-new guests.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const already = localStorage.getItem("teklrn-onboarded");
    if (!user && !already && engagement.xp === 0 && engagement.counts.reads === 0) {
      setShowCoachmark(true);
    }
    const dismiss = () => {
      setShowCoachmark(false);
      try { localStorage.setItem("teklrn-onboarded", "1"); } catch {}
    };
    window.addEventListener("click", dismiss, { once: true, passive: true });
    window.addEventListener("keydown", dismiss, { once: true, passive: true });
    return () => {
      window.removeEventListener("click", dismiss);
      window.removeEventListener("keydown", dismiss);
    };
  }, [user, engagement.xp, engagement.counts.reads]);

  // Cycle 52: Scroll-aware header collapse on mobile.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => {
      if (window.innerWidth < 768) setCompactHeader(window.scrollY > 240);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Cycle 52: mobile breakpoint via effect (avoids hydration mismatch).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Cycle 56: online / offline detection for resilience banner.
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Cycle 53: open notification drawer clears unread badge.
  useEffect(() => {
    if (showNotifications && notifUnread > 0) {
      setNotifUnread(0);
      try { localStorage.setItem("teklrn-notif-unread", "0"); } catch {}
    }
  }, [showNotifications]);

  // Cycle 46: Command palette keyboard triggers (Cmd/Ctrl+K, /, Esc).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowCmdPalette((v) => !v);
        setCmdQuery("");
      } else if (e.key === "/" && !showCmdPalette) {
        e.preventDefault();
        setShowCmdPalette(true);
        setCmdQuery("");
      } else if (e.key === "Escape") {
        setShowCmdPalette(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [showCmdPalette]);

  // Leaderboard: seeded curators plus the current user, ranked by XP.
  const seedCurators = [
    { id: "curator-1", name: "Lena Dev", handle: "lenadev", xp: 3420, isPro: true, initials: "LD" },
    { id: "curator-2", name: "Marcus Tech", handle: "marcustech", xp: 2980, isPro: true, initials: "MT" },
    { id: "curator-3", name: "Samira AI", handle: "samiraai", xp: 2610, isPro: false, initials: "SA" },
    { id: "curator-4", name: "Diego Web", handle: "diegoweb", xp: 2100, isPro: false, initials: "DW" },
    { id: "curator-5", name: "Ava Data", handle: "avadata", xp: 1850, isPro: true, initials: "AD" },
  ];
  const leaderboard = useMemo(() => {
    const meEntry = meOr
      ? {
          id: meOr.id,
          name: meOr.name,
          handle: meOr.username ?? meOr.id.slice(0, 6),
          xp: engagement.xp,
          isPro: pro,
          initials: (meOr.name ?? "U")
            .split(" ")
            .map((w) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "U",
        }
      : null;
    const list = [...seedCurators];
    if (meEntry && !list.some((e) => e.id === meEntry.id)) list.push(meEntry);
    return list.sort((a, b) => b.xp - a.xp);
  }, [engagement.xp, meOr]);

  const trendingIds = useMemo(() => {
    const ids = new Set<string>();
    if (!feed.length) return ids;
    const sorted = feed.map((p) => p.likeCount).sort((a, b) => b - a);
    const threshold = Math.max(sorted[Math.floor(sorted.length * 0.9)] ?? 0, 5);
    feed.forEach((p) => {
      if (p.likeCount >= threshold) ids.add(p.id);
    });
    return ids;
  }, [feed]);

  const trending = useMemo(() => {
    return [...feed].sort((a, b) => b.likeCount - a.likeCount).slice(0, 5);
  }, [feed]);

  const storyAuthors = useMemo(() => {
    const map = new Map<string, { author: PostView["author"]; count: number }>();
    feed.forEach((p) => {
      const a = p.author;
      if (!a?.id) return;
      const cur = map.get(a.id);
      if (cur) cur.count += 1;
      else map.set(a.id, { author: a, count: 1 });
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 14);
  }, [feed]);

  const baseFeed = hashtagFilter ? filterByHashtag(feed, hashtagFilter) : feed;
  // Text-only posts are shown as-is; a post only renders a video when it
  // carries its own (pv.video), never a stock/search clip.
  let filteredFeed = baseFeed;
  if (authorFilter) filteredFeed = filteredFeed.filter((p) => p.author?.id === authorFilter);
  if (tabMode === "videos") filteredFeed = filteredFeed.filter((p) => !!p.video);
  if (tabMode === "saved") filteredFeed = filteredFeed.filter((p) => bookmarks.includes(p.id) && (!collectionFilter || (collections[collectionFilter] ?? []).includes(p.id)));
  if (topicFilter) filteredFeed = filteredFeed.filter((p) => p.topic?.includes(topicFilter));
  const visibleFeed = filteredFeed.filter((p) => !reported.has(p.id));
  const windowedFeed = visibleFeed;
  // Cycle 45 — Smart content pacing: alternate content types so users never
  // see 3+ identical blocks in a row (video → image → text → video ...).
  const pacedFeed = useMemo(() => {
    const typeOf = (p: PostView) => p.video ? "video" : (p.media && p.media.length > 0 ? "image" : "text");
    const buckets: Record<string, PostView[]> = { video: [], image: [], text: [] };
    visibleFeed.forEach((p) => { const t = typeOf(p); buckets[t].push(p); });
    const out: PostView[] = [];
    let last = "";
    let run = 0;
    const remaining = { ...buckets };
    while (Object.values(remaining).some((b) => b.length > 0)) {
      // Pick the bucket that differs from last and has items; round-robin.
      const order = ["video", "image", "text"].filter((t) => t !== last || run < 2);
      let picked = order.find((t) => remaining[t].length > 0);
      if (!picked) picked = ["video", "image", "text"].find((t) => remaining[t].length > 0);
      if (!picked) break;
      out.push(remaining[picked].shift() as PostView);
      if (picked === last) run += 1; else { last = picked; run = 1; }
    }
    return out;
  }, [visibleFeed]);

  // Cursor-based batch fetch: appends the next page of server-aggregated
  // posts, deduped against what we already have. When the finite pool is
  // exhausted it loops back to evergreen page 1 (clearing the exclude list
  // except the most recent screenful) so the scroll never hits a hard wall.
  const fetchMore = useCallback(async (): Promise<boolean> => {
    if (fetchingMoreRef.current) return false;
    fetchingMoreRef.current = true;
    setLoadingMore(true);
    setFetchError(null);
    try {
      const baseExcluded = [
        ...feedStateRef.current.map((p) => p.id),
        ...pendingStateRef.current.map((p) => p.id),
      ];
      const excluded = Array.from(new Set([...baseExcluded, ...skippedIdsRef.current.slice(-120)]));

      const page = await fetchFeedPage(hasMore && pageCursor ? pageCursor : undefined, excluded);
      const add = page.posts.filter((p) => !feedStateRef.current.some((prev) => prev.id === p.id));

      // Pool exhausted or no new posts: loop back to evergreen page 1 (full
      // replacement) so the scroll never hits a hard wall. The user re-sees
      // the newest evergreen posts and can keep scrolling indefinitely.
      if (add.length === 0 && !exhaustedRef.current) {
        exhaustedRef.current = true;
        const loopPage = await fetchFeedPage(undefined, []);
        if (loopPage.posts.length > 0) {
          setFeed(loopPage.posts);
          saveCached(activeKeyStateRef.current, loopPage.posts);
          setPageCursor(loopPage.nextCursor);
          setHasMore(loopPage.hasMore);
          exhaustedRef.current = false;
          return true;
        }
        setFetchError("Feed caught up — check back shortly for new posts.");
        return false;
      }

      const nextFeed = [...feedStateRef.current, ...add].slice(0, 200);
      const nextFeedIds = new Set(nextFeed.map((p) => p.id));
      skippedIdsRef.current = [...skippedIdsRef.current, ...page.rawIds]
        .filter((id) => !nextFeedIds.has(id))
        .slice(-120);
      if (add.length > 0) {
        setFeed(nextFeed);
        saveCached(activeKeyStateRef.current, nextFeed);
      }
      setPageCursor(page.nextCursor);
      setHasMore(page.hasMore);
      return add.length > 0 || page.hasMore;
    } catch {
      setFetchError("Couldn't load more posts. Check your connection and try again.");
      return false;
    } finally {
      fetchingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [fetchFeedPage, hasMore, pageCursor]);

  const fetchMoreRef = useRef(fetchMore);
  useEffect(() => {
    fetchMoreRef.current = fetchMore;
  });

  // Fetch the next batch from the server using the cursor, dedupe against
  // what we already have. Appends one batch per call — no while loop, so
  // scrolling fetches one page at a time and never burns through the feed.
  // refillVisible is stable and always calls the latest fetchMore (via a
  // ref) so an observer re-subscription can't refetch a stale page.
  const refillVisible = useCallback(() => {
    void fetchMoreRef.current();
  }, []);

  // Reset the scroll window whenever the view changes.
  useEffect(() => {
    setScrollOffset(0);
    fetchingMoreRef.current = false;
    exhaustedRef.current = false;
    setFocusedIdx(-1);
  }, [activeKey, hashtagFilter, tabMode, authorFilter]);

  useEffect(() => {
    windowedRef.current = windowedFeed;
    handlersRef.current = { onLike, onBookmark, onToggleComments };
  });

  // Keep the keyboard focus index inside the current virtual window.
  useEffect(() => {
    if (focusedIdx >= windowedFeed.length) setFocusedIdx(windowedFeed.length - 1);
  }, [scrollOffset, windowedFeed.length, focusedIdx]);

  // Seen-post observer: awards read/watch XP the first time a post is
  // mostly on screen this session.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting || en.intersectionRatio < 0.5) return;
          const el = en.target as HTMLElement;
          const id = el.getAttribute("data-post-id");
          if (!id || seenPostIdsRef.current.has(id)) return;
          seenPostIdsRef.current.add(id);
          if (el.getAttribute("data-has-video") === "1") {
            gainRef.current("watch");
            questIncrement("watches");
          } else {
            gainRef.current("read");
            questIncrement("reads");
          }
        });
      },
      { threshold: [0.5] }
    );
    seenObserverRef.current = observer;
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const observer = seenObserverRef.current;
    const root = scrollRootRef.current;
    if (!observer || !root) return;
    root.querySelectorAll("[data-post-id]").forEach((el) => {
      const id = el.getAttribute("data-post-id");
      if (id && !observedIdsRef.current.has(id)) {
        observedIdsRef.current.add(id);
        observer.observe(el);
      }
    });
  }, [windowedFeed]);

  // Bottom sentinel fires ~600px before the true bottom (rootMargin bottom
  // margin), i.e. well before the user reaches the end — fetch the next page
  // so there's always more content. Top sentinel snaps back to the top.
  useEffect(() => {
    const bottom = sentinelRef.current;
    const top = topSentinelRef.current;
    if (!bottom || !top) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const target = en.target as HTMLElement;
          if (target === bottom) {
            void refillVisible();
          } else if (target === top) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        });
      },
      { rootMargin: "0px 0px 800px 0px" },
    );
    observer.observe(bottom);
    observer.observe(top);
    return () => observer.disconnect();
    }, [refillVisible, visibleFeed.length]);

  // Reading progress bar.
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        setScrollPct(max > 0 ? Math.min(100, Math.round((h.scrollTop / max) * 100)) : 0);
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keyboard flow: j/k move between posts, l likes, b bookmarks.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const list = windowedRef.current;
      if (!list.length) return;
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        setFocusedIdx((prev) => {
          const next = e.key === "j" ? Math.min(prev + 1, list.length - 1) : Math.max(prev - 1, 0);
          requestAnimationFrame(() => {
            scrollRootRef.current
              ?.querySelectorAll("[data-post-id]")
              [next]?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
          return next;
        });
      } else if (e.key === "l" && focusedIdx >= 0 && list[focusedIdx]) {
        void handlersRef.current.onLike(list[focusedIdx]);
      } else if (e.key === "b" && focusedIdx >= 0 && list[focusedIdx]) {
        handlersRef.current.onBookmark(list[focusedIdx]);
      } else if (e.key === "c" && focusedIdx >= 0 && list[focusedIdx]) {
        handlersRef.current.onToggleComments(list[focusedIdx]);
      } else if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts(true);
      } else if (e.key === "Escape") {
        setShowShortcuts(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusedIdx]);

  function selectAuthor(id: string) {
    setAuthorFilter((prev) => (prev === id ? "" : id));
    setTabMode("foryou");
    if (!seenAuthors.includes(id)) {
      const next = [...seenAuthors, id];
      setSeenAuthors(next);
      saveSeenAuthors(next);
    }
  }

  function clearInterests() {
    setInterests([]);
    saveInterests([]);
    setActiveKey(DEFAULT_KEY);
    setHashtagFilter("");
    setAuthorFilter("");
    setTabMode("foryou");
    setScrollOffset(0);
  }

  function navReset() {
    setHashtagFilter("");
    setAuthorFilter("");
    setTabMode("foryou");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-6">
      <ProfileHeader />
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_300px] gap-6">
        {/* Left nav */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-1">
            <div className="flex items-center gap-2 px-3 py-2 mb-2">
              <img src="/2.2.png" alt="Teklrn" className="w-8 h-8 object-contain rounded-full p-[12%]" />
              <span className="text-white font-bold text-lg tracking-tight">Teklrn Social</span>
            </div>
            {(
              [
                {
                  label: "Home",
                  icon: "⌂",
                  active: tabMode === "foryou" && !authorFilter && !hashtagFilter,
                  onClick: navReset,
                },
                {
                  label: "Explore",
                  icon: "⌕",
                  active: false,
                  onClick: () => {
                    navReset();
                    setFeed((prev) => [...prev].sort(() => Math.random() - 0.5));
                    showToast("🔀 Shuffled — exploring");
                  },
                },
                {
                  label: "Bookmarks",
                  icon: "◑",
                  active: tabMode === "saved",
                  onClick: () => {
                    setHashtagFilter("");
                    setAuthorFilter("");
                    setTabMode((t) => (t === "saved" ? "foryou" : "saved"));
                  },
                },
                {
                  label: "Profile",
                  icon: "◍",
                  active: false,
                  onClick: () => {
                    if (!user) return openAuth("up");
                    navReset();
                    showToast(`👋 ${meOr.name}`);
                  },
                },
              ] as const
            ).map((item) => (
              <button
                key={item.label}
                onClick={item.onClick}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-full text-[15px] cursor-pointer transition-colors text-left w-full ${item.active ? "text-white bg-white/10 font-semibold" : "text-gray-300 hover:bg-white/5"}`}
              >
                <span className="text-xl">{item.icon}</span>
                {item.label}
                {item.label === "Bookmarks" && bookmarks.length > 0 && (
                  <span className="ml-auto text-[10px] font-bold bg-brand-blue text-white rounded-full px-1.5 py-px">
                    {bookmarks.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>

        {/* Feed. NOTE: no overflow-hidden here — it breaks position:sticky
            for the header inside (creates its own scroll container). */}
        {!isOnline && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[10005] flex justify-center w-full max-w-xs px-3" style={{ top: "64px" }}>
            <div className="bg-amber-900/90 border border-amber-500/40 rounded-full px-4 py-2 shadow-2xl backdrop-blur animate-in fade-in slide-in-from-top-2 duration-300">
              <span className="text-xs font-bold text-amber-200 flex items-center gap-1">⚠ Offline — cached feed</span>
            </div>
          </div>
        )}
        <main className="border border-white/10 rounded-2xl bg-[#0b0b0d]">
            {/* Holiday & Year-End 2x XP Sprint — Cycle 25 */}
            {(() => {
              const d = new Date();
              const isHoliday = d.getMonth() === 11 && d.getDate() >= 20;
              const isWeekend = [0, 6].includes(d.getDay());
              return isHoliday || isWeekend;
            })() && (
              <div className="px-4 py-2 bg-gradient-to-r from-amber-500/20 via-pink-500/20 to-amber-500/20 border-b border-amber-500/30 text-center">
                <span className="text-xs font-bold text-amber-300">🎄 Holiday & Year-End 2x XP Sprint — Live Now · every action earns double XP!</span>
              </div>
            )}
            {/* 2026 Tech & AI Wrapped card — Cycle 25 */}
            <div className="px-4 py-2 border-b border-white/10 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-indigo-300">✨ 2026 Tech & AI Wrapped</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">Your year in tech — tap to see your highlights</div>
                </div>
                <button
                  onClick={() => showToast("Wrapped — coming soon!")}
                  className="rounded-full bg-indigo-500/20 border border-indigo-500/40 px-3 py-1 text-[10px] font-bold text-indigo-200 hover:bg-indigo-500/30 transition-colors"
                >
                  View
                </button>
              </div>
            </div>
<div className="px-3 py-1.5 max-sm:px-2 max-sm:py-1 border-b border-white/10 sticky top-16 sm:top-20 sm:top-24 bg-[#0b0b0d]/95 backdrop-blur z-30 relative rounded-t-2xl social-sticky">
            {/* Trending Ticker Bar — Cycle 23 */}
            {!compactHeader && trending.length > 0 && (
              <div className="mb-2 -mx-4 px-2 py-1.5 bg-gradient-to-r from-amber-500/10 via-brand-blue/10 to-pink-500/10 border-b border-white/5 overflow-hidden">
                <div className="flex items-center gap-2 text-[10px] text-gray-400 mb-1">
                  <span className="font-bold text-amber-400">🔥 Trending Now</span>
                </div>
                <div className="overflow-hidden">
                  <div className="flex gap-4 animate-[marquee_20s_linear_infinite] whitespace-nowrap">
                    {trending.map((p, i) => (
                      <button
                        key={p.id}
                        onClick={() => jumpToPost(p.id)}
                        className="flex items-center gap-1.5 text-xs text-gray-300 hover:text-white transition-colors shrink-0"
                      >
                        <span className="text-amber-400 font-bold">#{i + 1}</span>
                        <span className="truncate max-w-[200px]">{p.topic}</span>
                        <span className="text-gray-600">·</span>
                        <span className="text-gray-500">{p.likeCount} likes</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">Home</h1>
              <p className="text-gray-500 text-xs">Real people, real discussions</p>
            </div>
            <div className={`flex flex-wrap items-center gap-1.5 ${compactHeader ? "max-sm:hidden max-sm:mt-0 mt-1" : "mt-2 max-sm:mt-1"}`}>
              <button
                onClick={() => setShowInterests((s) => !s)}
                className="flex items-center gap-1.5 text-xs max-sm:text-[11px] font-medium text-brand-blue hover:text-brand-blue border border-brand-blue/30 rounded-full px-2.5 py-1 max-sm:px-2 max-sm:py-0.5 transition-colors"
                aria-label="Edit interests"
                title="Edit interests"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
                <span>Interests</span>
              </button>
              <span
                className="flex items-center gap-1 text-xs font-bold text-orange-400 border border-orange-400/30 rounded-full px-2.5 py-1.5"
                title={`${engagement.streak}-day streak · best ${engagement.longestStreak}`}
              >
                <span className="flame-pulse">🔥</span>
                {engagement.streak}
              </span>
              {/* Badges — Cycle 37 */}
              {!compactHeader && (
              <div className="flex flex-wrap gap-1">
                {engagement.streak >= 3 && <span className="rounded-full bg-orange-500/20 text-orange-300 text-[10px] font-bold px-2 py-0.5 border border-orange-500/30">🔥 Streak</span>}
                {bookmarks.length > 0 && <span className="rounded-full bg-white/15 text-white text-[10px] font-bold px-2 py-0.5 border border-white/20">🔖 Collector</span>}
                {engagement.xp >= 3000 && <span className="rounded-full bg-brand-blue/20 text-brand-blue text-[10px] font-bold px-2 py-0.5 border border-brand-blue/30">🏅 Veteran</span>}
                {pro && <span className="rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black text-[10px] font-bold px-2 py-0.5">⭐ Pro</span>}
              </div>
            )}
              <button
                onClick={() => {
                  const next = (digestsUsedToday || 0) + 1;
                  setDigestsUsedToday(next);
                  try { localStorage.setItem(`teklrn-catchmeup-${dayKey(new Date())}`, String(next)); } catch {}
                  setShowCatchMeUp(true);
                }}
                className={`flex items-center gap-1 text-xs max-sm:text-[11px] font-bold ${digestsUsedToday >= 1 && !pro ? "border-white/10 bg-white/5 text-gray-300" : "border-amber-500/40 bg-amber-500/20 text-amber-300 hover:bg-amber-500/40 transition-colors"} rounded-full px-2.5 py-1 max-sm:px-2 max-sm:py-0.5 ${digestsUsedToday >= 1 && !pro ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                title={digestsUsedToday >= 1 && !pro ? "1 free digest used — upgrade to Pro for unlimited" : "Catch up on top stories in 30s"}
                disabled={digestsUsedToday >= 1 && !pro}
              >
                <span className="text-[11px]">⚡</span>
                <span className="text-[11px] font-bold">Catch Me Up</span>
                {digestsUsedToday >= 1 && !pro && (
                  <span className="text-[10px] text-gray-500 ml-1">Pro</span>
                )}
              </button>
              <span
                className="flex items-center gap-2 text-xs text-gray-300 border border-white/10 rounded-full px-2.5 py-1.5"
                title={`${levelInfo.title} · ${levelInfo.progress}/100 XP to next level`}
              >
                <span className="font-bold text-white">Lv {levelInfo.level}</span>
                <span className="hidden sm:block w-14 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <span className="block h-full bg-brand-blue transition-[width] duration-300" style={{ width: `${levelInfo.progress}%` }} />
                </span>
                <span className="text-gray-500">{engagement.xp} XP</span>
              </span>
              {/* Topic Quick Filters — Cycle 36 */}
              <div className="flex flex-wrap gap-1 mt-2">
                {["AI", "Dev", "Videos", "Startup", "Design"].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTopicFilter(t)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${topicFilter === t ? "bg-brand-blue text-white border-brand-blue" : "bg-white/5 text-gray-400 border-white/10 hover:border-white/25 hover:text-white"}`}
                  >
                    #{t}
                  </button>
                ))}
                <button
                  onClick={() => setTopicFilter(null)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${topicFilter === null ? "bg-brand-blue text-white border-brand-blue" : "bg-white/5 text-gray-400 border-white/10"}`}
                >
                  All
                </button>
              </div>
              {user ? (
                <button onClick={signOut} className="text-xs text-gray-400 hover:text-white border border-white/10 rounded-full px-3 py-1 transition-colors">
                  Sign out
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button onClick={() => openAuth("in")} className="text-xs text-gray-300 hover:text-white border border-white/15 rounded-full px-3 py-1 transition-colors">
                    Sign in
                  </button>
                  <button onClick={() => openAuth("reset")} className="text-xs text-gray-400 hover:text-white border border-white/15 rounded-full px-3 py-1 transition-colors">
                    Forgot password?
                  </button>
                  <button onClick={() => openAuth("up")} className="text-xs font-semibold text-white bg-brand-blue rounded-full px-3 py-1 hover:bg-brand-blueDark transition-colors">
                    Sign up
                  </button>
                </div>
              )}
            </div>
            {/* Feed tabs live inside the sticky header so they stay pinned
                below the navbar and are never scrolled under it. */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { mode: "foryou", label: "For You" },
                  { mode: "videos", label: "▶ Videos" },
                  { mode: "saved", label: "🔖 Saved" },
                ] as const
              ).map((t) => (
                <button
                  key={t.mode}
                  onClick={() => setTabMode(t.mode)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    tabMode === t.mode
                      ? "bg-brand-blue text-white"
                      : "bg-white/5 text-gray-300 border border-white/10 hover:border-white/25"
                  }`}
                >
                  {t.label}
                  {t.mode === "saved" && bookmarks.length > 0 ? ` (${bookmarks.length})` : ""}
                </button>
              ))}
              {tabMode === "saved" && bookmarks.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    onClick={() => setCollectionFilter(null)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors ${collectionFilter === null ? "bg-brand-blue text-white border-brand-blue" : "bg-white/5 text-gray-400 border-white/10 hover:border-white/25 hover:text-white"}`}
                  >
                    All ({bookmarks.length})
                  </button>
                  {Object.entries(collections).map(([name, ids]) => (
                    <button
                      key={name}
                      onClick={() => setCollectionFilter(name)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors ${collectionFilter === name ? "bg-brand-blue text-white border-brand-blue" : "bg-white/5 text-amber-300 border-amber-500/30 hover:bg-white/10 hover:text-white"}`}
                    >
                      {name} ({ids.length})
                    </button>
                  ))}
                  <button
                    onClick={exportReadingList}
                    className="rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold px-2 py-0.5 border border-emerald-500/30 hover:bg-emerald-500/30 transition-colors"
                  >
                    📤 Export List +25 XP
                  </button>
                </div>
              )}
              {tabMode === "videos" && (
                <button
                  onClick={() => setAutoAdvance((p) => !p)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    autoAdvance
                      ? "bg-amber-500 text-black"
                      : "bg-white/5 text-gray-300 border border-white/10 hover:border-white/25"
                  }`}
                  title={autoAdvance ? "Auto-advance on" : "Auto-advance off"}
                >
                  {autoAdvance ? "⏯️ Advance On" : "⏯️ Advance Off"}
                </button>
              )}
              {authorFilter && (
                <button
                  onClick={() => setAuthorFilter("")}
                  className="rounded-full px-3 py-1 text-xs font-semibold bg-white/10 text-white border border-white/15 hover:border-white/30 transition-colors"
                >
                  {storyAuthors.find((s) => s.author.id === authorFilter)?.author.name ?? "Author"} ✕
                </button>
              )}
              <span className="ml-auto hidden sm:block text-[11px] text-gray-600">
                j / k move · l like · b save{" "}
                <span
                  onClick={() => setShowShortcuts(true)}
                  className="ml-1 inline-flex cursor-pointer items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/10 border border-white/10 text-white text-[10px] font-mono hover:bg-white/20 transition-colors"
                >
                  ?
                </span>
              </span>
            </div>
            <div
              className="absolute bottom-0 left-0 h-0.5 bg-brand-blue transition-[width] duration-150"
              style={{ width: `${scrollPct}%` }}
            />
          </div>

          {/* New posts pill: fixed overlay so appearing/disappearing never
              shifts the feed layout (no flicker). New posts stay hidden
              until the user clicks, X-style. */}
          {pendingPosts.length > 0 && (
            <div
              ref={bannerRef}
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-brand-blue text-white text-sm font-semibold shadow-lg flex items-center gap-3 cursor-pointer hover:bg-brand-blueDark transition-colors"
              onClick={applyPending}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && applyPending()}
            >
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{pendingPosts.length} new post{pendingPosts.length > 1 ? "s" : ""}</span>
              </div>
              <span>Show</span>
            </div>
          )}

          {fetchError && (
            <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-400/30 bg-orange-400/10 px-3 py-2 text-xs text-orange-200">
              <span>{fetchError}</span>
              <button
                onClick={() => void fetchMore()}
                disabled={loadingMore}
                className="font-semibold text-white underline underline-offset-2 disabled:opacity-50"
              >
                {loadingMore ? "Retrying…" : "Retry"}
              </button>
            </div>
          )}

          {/* Stories row (scrolls away under the sticky header) */}
          {storyAuthors.length > 0 && (
            <div className="border-b border-white/10 px-3 py-3">
              <div className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  onClick={() => {
                    setAuthorFilter("");
                    setTabMode("foryou");
                  }}
                  className="flex flex-col items-center gap-1 shrink-0 w-[64px]"
                >
                  <span
                    className={`rounded-full p-[2.5px] ${!authorFilter ? "bg-brand-blue" : "bg-white/15"}`}
                  >
                    <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#151518] text-xl text-white">
                      ⌂
                    </span>
                  </span>
                  <span className="text-[11px] text-gray-400 truncate w-full text-center">All</span>
                </button>
                {storyAuthors.map((s) => (
                  <button key={s.author.id} onClick={() => selectAuthor(s.author.id)} className="flex flex-col items-center gap-1 shrink-0 w-[64px]">
                    <span className={`rounded-full p-[2.5px] transition-all active:scale-95 ${authorFilter === s.author.id ? "bg-brand-blue" : seenAuthors.includes(s.author.id) ? "bg-white/15" : "bg-gradient-to-tr from-amber-400 via-pink-500 to-brand-blue"}`}>
                      <Avatar persona={{ name: s.author.name, handle: s.author.username ?? "", from: s.author.from_color, to: s.author.to_color, logo: s.author.logo, verified: s.author.verified ?? false }} size={52} />
                    </span>
                    <span className="text-[11px] text-gray-400 truncate w-full text-center">{s.author.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reply to Story quick reactions — Cycle 7 */}
          {authorFilter && user && (
            <div className="px-3 py-2 border-b border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs text-gray-400">Reply to story</span>
                <span className="text-[10px] text-gray-500 truncate w-24">{storyAuthors.find((s) => s.author.id === authorFilter)?.author.name ?? ""}</span>
              </div>
              <div className="flex gap-2">
                {["🔥", "🚀", "🤯", "💡"].map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      gain("comment", "Story reaction");
                      showToast(`${emoji} +5 XP`);
                      setAuthorFilter("");
                    }}
                    className="rounded-full bg-white/10 border border-white/10 text-xl px-2 py-1 hover:bg-white/20 transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Composer */}
          {user ? (
            <form onSubmit={createPostHandler} className="flex gap-3 px-4 py-3 border-b border-white/10">
              <Avatar persona={{ name: meOr.name, handle: meOr.username ?? "me", from: meOr.from_color, to: meOr.to_color }} />
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <input
                    value={composeText}
                    onChange={(e) => setComposeText(e.target.value)}
                    placeholder="What's happening?"
                    className="w-full bg-transparent text-gray-100 placeholder-gray-500 py-2 text-[15px] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={composeTopic}
                    onChange={(e) => setComposeTopic(e.target.value)}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-brand-blue"
                  >
                    {topics.map((t) => (
                      <option key={t} value={t}>
                        #{t}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!composeText.trim() || composing}
                    className={`rounded-full text-white text-sm font-semibold px-5 py-1.5 transition-colors disabled:opacity-40 ${
                      composing
                        ? "bg-gray-600 cursor-not-allowed"
                        : "bg-brand-blue hover:bg-brand-blueDark"
                    }`}
                  >
                    {composing ? "Posting…" : "Post"}
                  </button>
                </div>
              </div>
            </form>
          ) : null}

          {/* Hashtag filter active indicator */}
          {hashtagFilter && (
            <div className="px-4 py-2 flex items-center gap-2 bg-white/5 border-b border-white/10">
              <button
                onClick={clearHashtagFilter}
                className="flex items-center gap-1 text-xs text-brand-blue hover:text-brand-blueDark transition-colors"
              >
                <span>#{hashtagFilter}</span>
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <span className="text-xs text-gray-400">Showing posts tagged #{hashtagFilter}</span>
            </div>
          )}

          {/* Feed content */}
          <div className="relative mt-1" ref={scrollRootRef} style={{ overflowAnchor: "none" }}>
            {visibleFeed.length === 0 && pendingPosts.length === 0 ? (
              hashtagFilter ? (
                <div className="px-4 py-12 text-center">
                  <p className="text-gray-500 text-sm">No posts tagged #{hashtagFilter}.</p>
                </div>
              ) : !loaded ? (
                <div aria-hidden="true" className="px-4 py-4 space-y-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="animate-pulse">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-white/10" />
                        <div className="h-3 w-32 rounded bg-white/10" />
                      </div>
                      <div className="mt-3 h-3 w-3/4 rounded bg-white/10" />
                      <div className="mt-2 h-3 w-1/2 rounded bg-white/10" />
                      <div className="mt-3 aspect-video w-full rounded-2xl bg-white/5" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-12 text-center">
                  <p className="text-gray-500 text-sm">
                    {tabMode === "saved"
                      ? "No saved posts yet — tap the bookmark icon on any post."
                      : tabMode === "videos"
                        ? "No videos in this feed right now. Try For You."
                        : authorFilter
                          ? "No posts from this author in the current feed."
                          : "No posts yet. Tap Interests to select topics."}
                  </p>
                  {tabMode === "foryou" && !hashtagFilter && !authorFilter && interests.length > 0 && (
                    <button
                      onClick={clearInterests}
                      className="mt-3 rounded-full border border-white/15 px-4 py-1.5 text-xs font-semibold text-gray-300 transition-colors hover:border-white/30"
                    >
                      Clear interests
                    </button>
                  )}
                  {tabMode === "foryou" && !hashtagFilter && !authorFilter && hasMore && (
                    <button
                      onClick={() => void fetchMore()}
                      disabled={loadingMore}
                      className="mt-2 text-xs font-semibold text-brand-blue hover:text-brand-blueDark disabled:opacity-50"
                    >
                      {loadingMore ? "Loading…" : "Load more posts"}
                    </button>
                  )}
                </div>
              )
            ) : (
              <div
                ref={feedRef}
                className={`mt-1 ${tabMode === "videos" ? "overflow-y-scroll scroll-snap-type-y mandatory h-[calc(100vh-256px)]" : ""}`}
                style={{ scrollBehavior: "smooth" }}
              >
                <div ref={topSentinelRef} className="h-4" />
                <VideoProvider>
                  <HookPost />
                  {pacedFeed.map((pv, i) => {
                    return (
                      <div
                        key={pv.id}
                        data-post-id={pv.id}
                        data-has-video={pv.video ? "1" : "0"}
                        ref={i === windowedFeed.length - 1 ? feedRef : undefined}
                        className={`scroll-snap-start ${tabMode === "videos" ? "min-h-[440px] flex flex-col" : ""} ${focusedIdx === i ? "ring-2 ring-inset ring-brand-blue/60" : ""}`}
                      >
                        <>
                          <RealPost
                            pv={pv}
                            me={meOr}
                            following={following.has(pv.author?.id ?? "")}
                            bookmarked={bookmarks.includes(pv.id)}
                            trending={trendingIds.has(pv.id)}
                            onHashtagClick={onHashtagClick}
                            onLike={() => onLike(pv)}
                            onRepost={() => onRepost(pv)}
                            onComment={(body) => onComment(pv, body)}
                            onToggleComments={() => onToggleComments(pv)}
                            onFollow={() => onFollow(pv.author?.id ?? "")}
                            onBookmark={() => onBookmark(pv)}
                            onShare={() => onShare(pv)}
                            onShareEarn={() => onShareEarn(pv)}
                            onReport={() => hidePost(pv.id)}
                          />
                          {(i + 1) % 7 === 0 && (
                            <SponsorSlot key={`sponsor-${i}`} index={i} />
                          )}
                        </>
                        {!pro && (i + 1) % 10 === 0 && <AdSlot key={`ad-${i}`} />}
                      </div>
                    );
                  })}
                {/* Persistent fixed-height loader container (never collapses,
                    so scroll position stays stable and no layout shift). */}
                <div className="min-h-[140px] flex items-center justify-center py-4">
                  {loadingMore && Array.from({ length: 3 }, (_, i) => (
                    <div key={`skeleton-${i}`} className="mb-2">
                      <SkeletonPost />
                    </div>
                  ))}
                </div>
                <MiniPlayer />
                </VideoProvider>
                {/* Explicit-height sentinel (never collapses to 0px) so the
                    IntersectionObserver always has a target to observe. */}
                <div ref={sentinelRef} onMouseEnter={() => { if (!loadingMore) void fetchMore(); }} className="min-h-[20px] h-[20px] w-full" />
              </div>
            )}
          </div>
        </main>
        <ScrollTop />

        {/* Cycle 53 — Mobile notification trigger (slim, top-right) */}
        {isMobile && (
          <button
            onClick={() => setShowNotifications((p) => !p)}
            className="fixed top-16 right-3 z-[9000] h-10 w-10 rounded-full bg-[#0b0b0d]/90 border border-white/15 backdrop-blur flex items-center justify-center text-sm shadow-xl"
            aria-label="Notifications"
          >
            🔔
            {notifUnread > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                {notifUnread > 9 ? "9+" : notifUnread}
              </span>
            )}
          </button>
        )}

        {/* Cycle 53 — Notification drawer modal (mobile) */}
        {isMobile && showNotifications && (
          <div className="fixed inset-0 z-[10004] bg-black/70 flex flex-col" onClick={() => setShowNotifications(false)}>
            <div className="absolute inset-0 bg-black/70" />
            <div className="relative mt-16 mx-3 mb-3 rounded-2xl bg-[#0b0b0d] border border-white/10 shadow-2xl flex flex-col max-h-[calc(100vh-120px)] overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                <span className="text-white font-bold text-sm">Notifications</span>
                <div className="flex items-center gap-2">
                  {notifications.length > 0 && (
                    <button onClick={() => { setNotifications([]); setNotifUnread(0); }} className="text-[10px] text-gray-400 hover:text-white">Clear</button>
                  )}
                  <button onClick={() => setShowNotifications(false)} className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white">✕</button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="px-3 py-6 text-xs text-gray-500 text-center">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="flex items-start gap-2 px-3 py-2.5 border-b border-white/5 last:border-0">
                      <span className="text-sm">{n.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-200">{n.text}</p>
                        <p className="text-[10px] text-gray-500">{n.time}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Cycle 54 — Bookmark folder picker ("Save to Collection") */}
        {showFolderPicker && folderPickTarget && (
          <div className="fixed inset-0 z-[10004] bg-black/70 flex items-center justify-center" onClick={() => { setShowFolderPicker(false); setFolderPickTarget(null); }}>
            <div className="relative w-full max-w-sm rounded-2xl bg-[#0b0b0d] border border-white/10 p-4 shadow-2xl text-white" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-white font-bold text-sm">Save to Collection</span>
                <button onClick={() => { setShowFolderPicker(false); setFolderPickTarget(null); }} className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white">✕</button>
              </div>
              <div className="space-y-2">
                {[
                  { id: "AI", label: "AI" },
                  { id: "Dev", label: "Dev" },
                  { id: "Videos", label: "Videos" },
                  { id: "Must Read", label: "Must Read" },
                ].map((folder) => {
                  const already = (collections[folder.id] ?? []).includes(folderPickTarget.id);
                  return (
                    <button
                      key={folder.id}
                      onClick={() => {
                        const coll = folder.id;
                        setBookmarks((prev) => [...prev, folderPickTarget.id]);
                        saveBookmarks([...bookmarks, folderPickTarget.id]);
                        setCollections((prev) => ({
                          ...prev,
                          [coll]: already ? prev[coll] : [...(prev[coll] ?? []), folderPickTarget.id],
                        }));
                        gain("bookmark", "Saved");
                        setShowFolderPicker(false);
                        setFolderPickTarget(null);
                      }}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border transition-colors hover:bg-white/5 ${already ? "bg-brand-blue/10 border-brand-blue/30" : "border-white/10 hover:border-white/25"}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">{folder.label}</span>
                      </div>
                      <span className={already ? "text-brand-blue font-bold text-xs" : "text-gray-500 text-xs"}>{already ? "✓ Saved" : "Add"}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    const name = window.prompt("New collection name");
                    if (name) {
                      setBookmarks((prev) => [...prev, folderPickTarget.id]);
                      saveBookmarks([...bookmarks, folderPickTarget.id]);
                      setCollections((prev) => ({
                        ...prev,
                        [name]: [...(prev[name] ?? []), folderPickTarget.id],
                      }));
                      gain("bookmark", "Saved");
                    }
                    setShowFolderPicker(false);
                    setFolderPickTarget(null);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 text-xs hover:bg-white/5 text-white transition-colors"
                >
                  <span className="text-lg">➕</span> <span>Create new collection</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Right sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4 social-sticky">
            {user ? (
              <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
                <div className="flex items-center gap-2">
                  <Avatar persona={{ name: meOr.name, handle: meOr.username ?? "me", from: meOr.from_color, to: meOr.to_color }} size={40} />
                  <div className="min-w-0">
                    <div className="text-white text-sm font-semibold truncate">{meOr.name}</div>
                    <div className="text-gray-500 text-xs truncate">@{meOr.username ?? meOr.id?.slice(0, 6) ?? ""}</div>
                  </div>
                </div>
                <MessageButton userId={meOr.id} me={meOr.id} />
              <div className="mt-2 relative">
                <button
                  onClick={() => setShowNotifications((p) => !p)}
                  className="flex items-center gap-2 w-full rounded-full border border-white/10 px-3 py-1.5 text-xs text-gray-300 hover:border-white/25 transition-colors"
                >
                  <span className="text-sm">🔔</span>
                  <span className="flex-1 text-left">Notifications</span>
                  {notifUnread > 0 && (
                    <span className="flex items-center justify-center min-w-5 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">
                      {notifUnread > 9 ? "9+" : notifUnread}
                    </span>
                  )}
                </button>
                {showNotifications && (
                  <div className="absolute left-0 right-0 mt-1 z-40 rounded-xl bg-[#0b0b0d] border border-white/10 shadow-2xl overflow-hidden">
                    <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                      <span className="text-white font-bold text-sm">Notifications</span>
                      <button onClick={() => setNotifications([])} className="text-[10px] text-gray-400 hover:text-white">Clear</button>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-3 py-4 text-xs text-gray-500 text-center">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className="flex items-start gap-2 px-3 py-2 border-b border-white/5 last:border-0">
                            <span className="text-sm">{n.icon}</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-gray-200 truncate">{n.text}</p>
                              <p className="text-[10px] text-gray-500">{n.time}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
</div>
              </div>
            ) : (
              <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
                <h2 className="text-white font-bold text-base mb-2">Join the conversation</h2>
                <p className="text-gray-500 text-xs mb-3">Real people and live discussions.</p>
                <button onClick={() => openAuth("up")} className="w-full rounded-full bg-brand-blue text-white text-sm font-semibold py-2 hover:bg-brand-blueDark transition-colors">
                  Sign in / Sign up
                </button>
              </div>
            )}

            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <div className="flex items-center justify-between">
                <span className="text-white font-bold text-base">
                  <span className="flame-pulse">🔥</span> {engagement.streak}-day streak{" "}
                  <span className="text-[10px] text-gray-500 ml-1">⏳ {Math.floor(streakSecondsLeft / 3600)}h {Math.floor((streakSecondsLeft % 3600) / 60)}m left</span>
                </span>
                <span className="text-gray-500 text-xs">Best {engagement.longestStreak}</span>
                {pro && (
                  <span className="text-[10px] font-bold bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black rounded-full px-1.5 py-px">Streak Freeze</span>
                )}
              </div>
              {/* Cycle 49 — 7-day streak calendar */}
              <div className="mt-3 flex items-center justify-between text-[10px] text-gray-500">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => {
                  const done = i >= 7 - Math.min(engagement.streak, 7);
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div
                        className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                          done ? "bg-amber-500 text-black shadow-[0_0_10px_rgba(245,158,11,0.6)]" : "bg-white/5 text-gray-600 border border-white/10"
                        }`}
                      >
                        {done ? "✓" : ""}
                      </div>
                      <span className={done ? "text-amber-400 font-bold" : "text-gray-600"}>{d}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 text-center text-[10px] text-gray-500">
                💾 Bookmark this page / Add to Home Screen for +50 XP
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="font-bold text-white">
                  Lv {levelInfo.level} · {levelInfo.title}
                </span>
                <span className="text-gray-500">{engagement.xp} XP</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-pink-500 transition-[width] duration-500"
                  style={{ width: `${levelInfo.progress}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-3 text-center">
                <div>
                  <div className="text-white font-bold text-sm">{engagement.counts.reads}</div>
                  <div className="text-gray-500 text-[11px]">Read</div>
                </div>
                <div>
                  <div className="text-white font-bold text-sm">{engagement.counts.watches}</div>
                  <div className="text-gray-500 text-[11px]">Watched</div>
                </div>
                <div>
                  <div className="text-white font-bold text-sm">{engagement.counts.likes}</div>
                  <div className="text-gray-500 text-[11px]">Liked</div>
                </div>
              </div>
              {!user && (
                <button
                  onClick={() => openAuth("up")}
                  className="mt-3 w-full rounded-full border border-white/15 text-gray-200 text-xs font-semibold py-1.5 hover:border-white/35 transition-colors"
                >
                  Sign up to keep your streak
                </button>
              )}
            </div>

            {/* Daily Quests — Cycle 8 */}
            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-white font-bold text-base">🎯 Daily Quests</span>
                {quests.done && (
                  <span className="text-[10px] font-bold bg-green-500/20 text-green-400 rounded-full px-2 py-0.5">Complete</span>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <span>Read {quests.reads}/{QUEST_TARGETS.reads} posts</span>
                  <span className={quests.reads >= QUEST_TARGETS.reads ? "text-green-400 font-bold" : "text-gray-500"}>
                    {quests.reads >= QUEST_TARGETS.reads ? "✓" : "+25 XP"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <span>Watch {quests.watches}/{QUEST_TARGETS.watches} videos</span>
                  <span className={quests.watches >= QUEST_TARGETS.watches ? "text-green-400 font-bold" : "text-gray-500"}>
                    {quests.watches >= QUEST_TARGETS.watches ? "✓" : "+30 XP"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <span>Bookmark {quests.bookmarks}/{QUEST_TARGETS.bookmarks} post</span>
                  <span className={quests.bookmarks >= QUEST_TARGETS.bookmarks ? "text-green-400 font-bold" : "text-gray-500"}>
                    {quests.bookmarks >= QUEST_TARGETS.bookmarks ? "✓" : "+15 XP"}
                  </span>
                </div>
              </div>
              {quests.done && !user ? (
                <button
                  onClick={() => openAuth("up")}
                  className="mt-3 w-full rounded-full border border-white/15 text-gray-200 text-xs font-semibold py-1.5 hover:border-white/35 transition-colors"
                >
                  Sign up to claim Daily Chest
                </button>
              ) : quests.done ? (
                <button
                  onClick={() => {
                    showToast("💎 Daily Chest claimed! +100 XP");
                    try { localStorage.removeItem("teklrn-q-chest"); } catch {}
                    setQuests({ reads: 0, watches: 0, bookmarks: 0, done: false });
                    try { localStorage.removeItem(`teklrn-q-${dayKey(new Date())}`); } catch {}
                  }}
                  className="mt-3 w-full rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black text-xs font-bold py-1.5 hover:opacity-90 transition-opacity shadow-[0_0_15px_rgba(251,191,36,0.4)]"
                >
                  Claim Daily Chest +100 XP
                </button>
              ) : (
                <p className="mt-2 text-[10px] text-gray-500">Complete all 3 today for a +100 XP chest.</p>
              )}
            </div>

            {/* Cycle 43 — High-converting Pro checkout funnel */}
            <div className="border border-brand-blue/40 rounded-2xl p-4 bg-gradient-to-br from-brand-blue/10 to-transparent pro-glow relative overflow-hidden">
              <div className="absolute top-0 right-0 -mx-4 -mt-4 opacity-20">
                <div className="w-24 h-24 bg-brand-blue/20 rounded-full blur-[60px]"></div>
              </div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-white font-bold text-base">Teklrn Social Pro</span>
                  <span className="text-[10px] font-bold text-white bg-gradient-to-r from-brand-blue via-pro-violet to-brand-blue rounded-full px-2 py-0.5">PRO</span>
                </div>
                <span className="text-[10px] text-brand-blue font-bold bg-brand-blue/10 border border-brand-blue/20 rounded-full px-2 py-0.5">Best value</span>
              </div>
              <p className="text-xs text-gray-400 mb-3">Join 1,420+ developers &amp; tech curators on Pro — ad-free, unlimited AI, verified badge.</p>
              <ul className="mt-1 space-y-1 text-xs text-gray-300 mb-3">
                <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Ad-free feed</li>
                <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Holographic Pro badge</li>
                <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Unlimited AI Copilot</li>
                <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Streak Freeze</li>
                <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Post Insights</li>
              </ul>
              {/* Monthly vs Annual toggle */}
              <div className="flex items-center gap-2 mb-3 rounded-xl bg-white/5 border border-white/10 p-1">
                <button
                  onClick={() => setIsAnnual(false)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${!isAnnual ? "bg-brand-blue text-white shadow-[0_0_12px_rgba(59,130,246,0.5)]" : "text-gray-400 hover:text-white"}`}
                >
                  Monthly $10
                </button>
                <button
                  onClick={() => setIsAnnual(true)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${isAnnual ? "bg-brand-blue text-white shadow-[0_0_12px_rgba(59,130,246,0.5)]" : "text-gray-400 hover:text-white"}`}
                >
                  Annual $8/mo <span className="text-amber-400">(billed $96/yr)</span>
                </button>
              </div>
              <div className="mt-2 text-center">
                <span className={`text-2xl font-bold ${isAnnual ? "text-white" : "text-amber-400"}`}>
                  ${isAnnual ? "8" : "10"}
                </span>
                <span className="text-gray-500 text-xs">/mo</span>
                <span className="ml-1 text-[10px] text-amber-400 font-bold">Save {isAnnual ? "$24/yr (20%)" : ""}</span>
              </div>
              <a href="/billing?plan=pro" className="mt-3 block w-full text-center rounded-xl bg-gradient-to-r from-brand-blue via-pro-violet to-brand-blue text-white text-sm font-bold py-3 shadow-[0_0_20px_rgba(59,130,246,0.5)] hover:opacity-95 transition-all active:scale-[0.98]">
                Start 7-Day Free Trial
              </a>
              <p className="text-center text-[10px] text-gray-500 mt-1">Cancel anytime · Annual: $96/yr</p>
            </div>

            {/* Cycle 47 — Rising Voices Today */}
            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-orange-400 text-xl">🔥</span>
                <span className="text-white font-bold text-base">Rising Voices Today</span>
              </div>
              <div className="space-y-2">
                {[
                  { id: "rv-1", name: "Samira AI", handle: "samiraai", topic: "AI" },
                  { id: "rv-2", name: "Diego Web", handle: "diegoweb", topic: "Dev" },
                  { id: "rv-3", name: "Ava Data", handle: "avadata", topic: "Data" },
                ].map((c) => {
                  const followed = risingFollowed.has(c.id);
                  return (
                    <div key={c.id} className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white/5 transition-colors">
                      <div className="h-7 w-7 rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 flex items-center justify-center text-[10px] font-bold text-black border border-white/20">
                        {c.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-white text-xs font-semibold truncate">{c.name}</div>
                        <div className="text-[10px] text-gray-500 truncate">#{c.topic}</div>
                      </div>
                      <button
                        onClick={() => {
                          setRisingFollowed((prev) => {
                            const next = new Set(prev);
                            if (next.has(c.id)) next.delete(c.id);
                            else next.add(c.id);
                            return next;
                          });
                          if (!risingFollowed.has(c.id)) gain("follow", `Followed ${c.name}`);
                        }}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${followed ? "bg-white/10 text-gray-400 border border-white/15" : "bg-brand-blue/20 text-brand-blue border border-brand-blue/30 hover:bg-brand-blue/30"}`}
                      >
                        {followed ? "Following ✓" : "Follow · +10 XP"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Leaderboard — Cycle 6 */}
            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-yellow-500 text-xl">🏆</span>
                <span className="text-white font-bold text-base">Top Curators This Week</span>
              </div>
              <div className="space-y-2">
                {leaderboard.map((entry, idx) => {
                  const isMe = entry.id === meOr.id;
                  const rank = idx + 1;
                  const isProBadge = entry.isPro;
                  return (
                    <div
                      key={entry.id}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${isMe ? "bg-brand-blue/10 border border-brand-blue/30" : "hover:bg-white/5"}`}
                    >
                      <span className={`w-6 text-center font-bold ${rank <= 3 ? "text-yellow-400" : "text-gray-500"}`}>
                        {rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`}
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="h-6 w-6 rounded-full bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 flex items-center justify-center text-[10px] font-bold overflow-hidden border border-white/20">
                          {entry.initials}
                        </div>
                        <div className="min-w-0">
                          <div className={`flex items-center gap-1 text-white text-xs font-semibold truncate`}>
                            {entry.name}
                            {isProBadge && (
                              <span className="px-1 py-0.5 rounded text-[9px] font-bold bg-gradient-to-r from-amber-400 via-cyan-500 to-amber-400 text-black">PRO</span>
                            )}
                            {isMe && <span className="text-[10px] text-gray-400 ml-1">(you)</span>}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">@{entry.handle}</div>
                        </div>
                      </div>
                      <span className="ml-auto text-white font-bold">{entry.xp} XP</span>
                    </div>
                  );
                })}
              </div>
              {meOr && !leaderboard.some((e) => e.id === meOr.id) && (
                <div className="mt-3 border border-white/10 rounded-xl p-2 bg-white/5">
                  <div className="flex items-center justify-between text-xs text-white">
                    <span>Your rank</span>
                    <span className="font-bold text-brand-blue">#{leaderboard.length + 1}</span>
                  </div>
                  <div className="text-[10px] text-gray-400 mt-1">{engagement.xp} XP · {Math.max(0, 120 - engagement.xp)} XP to Top 25</div>
                </div>
              )}
            </div>

            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-white font-bold text-base">Invite friends</span>
                <span className="text-xs font-bold text-amber-400">{inviteCount}/{REFERRAL_GOAL}</span>
              </div>
              <p className="text-gray-400 text-xs mt-1 mb-3 leading-relaxed">
                The feed hits different with your people on it. Share Teklrn Social and earn XP.
              </p>
              <div className="mt-1 h-2 rounded-full bg-white/10 overflow-hidden mb-3">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-pink-500 transition-[width] duration-500"
                  style={{ width: `${Math.min((inviteCount / REFERRAL_GOAL) * 100, 100)}%` }}
                />
              </div>
              {inviteCount >= REFERRAL_GOAL ? (
                <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-3 mb-3">
                  <div className="text-xs font-bold text-green-400 mb-1">🎉 1 Month Free Pro Unlocked!</div>
                  <div className="text-[10px] text-gray-400">Share 3 friends to redeem your free month.</div>
                </div>
              ) : (
                <button
                  onClick={() => void inviteFriends()}
                  className="w-full rounded-full border border-white/15 text-gray-200 text-xs font-semibold py-1.5 hover:border-white/35 transition-colors"
                >
                  Share Teklrn Social
                </button>
              )}
              {inviteCount > 0 && (
                <p className="text-[10px] text-gray-500 mt-2">
                  {inviteCount} invite{inviteCount !== 1 ? "s" : ""} so far · +{INVITE_REWARD_XP} XP each
                </p>
              )}
            </div>

            <AdSlot format="vertical" />
          </div>
        </aside>
      </div>

      {xpToast && (
        <div
          key={xpToast.id}
          className="xp-toast fixed bottom-24 right-6 z-[9998] rounded-full bg-[#151518] border border-white/15 text-white text-sm font-semibold px-4 py-2 shadow-xl"
        >
          {xpToast.text}
        </div>
      )}

      {showInterests && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#0b0b0d] border border-white/10 rounded-2xl p-6">
            <h2 className="text-white text-xl font-bold mb-4">Select Interests</h2>
            <p className="text-gray-400 text-sm mb-6">Choose topics to personalize your feed.</p>
            <div className="flex flex-wrap gap-2">
              {topics.map((t) => {
                const on = interests.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => toggleInterest(t)}
                    className={`text-xs rounded-full px-3 py-1 border transition-colors ${
                      on ? "bg-brand-blue/20 border-brand-blue text-white" : "border-white/15 text-gray-400 hover:border-white/30"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setShowInterests(false)}
              className="w-full mt-6 rounded-full bg-brand-blue text-white font-semibold py-2.5 hover:bg-brand-blueDark transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {showGuestSave && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowGuestSave(false)} />
          <div className="relative w-full max-w-md rounded-2xl bg-gray-900 border border-white/10 p-6 shadow-2xl text-white animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-2xl">
                🔥
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold">Save Your Progress</h3>
                <p className="text-sm text-gray-300 mt-1">
                  You&apos;ve earned <span className="text-amber-400 font-bold">{guestSaveXp} XP</span> and started a Day 1 Streak! Create a free account to lock in your progress before your session resets.
                </p>
                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => { openAuth("up"); setShowGuestSave(false); }}
                    className="flex-1 rounded-full bg-brand-blue text-white font-semibold py-2.5 hover:bg-brand-blueDark transition-colors"
                  >
                    Create Free Account
                  </button>
                  <button
                    onClick={() => setShowGuestSave(false)}
                    className="px-4 py-2.5 rounded-full bg-white/10 text-gray-300 hover:bg-white/20 transition-colors"
                  >
                    Later
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAuth && <AuthModal initialMode={authMode} onClose={() => setShowAuth(false)} />}

      {/* Cycle 46 — Command palette */}
      {showCmdPalette && (
        <div className="fixed inset-0 z-[10005] flex items-start justify-center p-4 pt-24 bg-black/60 backdrop-blur-sm" onClick={() => setShowCmdPalette(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-gray-900 border border-white/10 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={cmdQuery}
              onChange={(e) => { setCmdQuery(e.target.value); }}
              placeholder="Search posts, jump to #AI, #Dev, #Videos, or run actions..."
              className="w-full px-4 py-3 bg-transparent border-b border-white/10 text-white placeholder-gray-500 focus:outline-none"
            />
            <div className="max-h-80 overflow-y-auto p-2">
              {/* Quick actions */}
              {cmdQuery === "" && (
                <>
                  <div className="text-[10px] font-bold text-gray-500 px-2 py-1 uppercase tracking-wider">Quick actions</div>
                  {[
                    { label: "✨ Open 2026 Wrapped", action: () => { setShowCatchMeUp(true); } },
                    { label: "🎯 View Daily Quests", action: () => { } },
                    { label: "⭐ Upgrade Pro", action: () => { } },
                  ].map((a) => (
                    <button
                      key={a.label}
                      onClick={() => { a.action(); setShowCmdPalette(false); }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-sm text-white flex items-center gap-2"
                    >
                      {a.label}
                    </button>
                  ))}
                  <div className="text-[10px] font-bold text-gray-500 px-2 py-1 mt-2 uppercase tracking-wider">Jump to</div>
                  {["#AI", "#Dev", "#Videos", "#Startup", "#Design"].map((h) => (
                    <button
                      key={h}
                      onClick={() => { setTopicFilter(h.slice(1)); setShowCmdPalette(false); }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-sm text-brand-blue font-semibold"
                    >
                      {h}
                    </button>
                  ))}
                </>
              )}
              {/* Search results */}
              {cmdQuery.trim() !== "" && (
                <>
                  <div className="text-[10px] font-bold text-gray-500 px-2 py-1 uppercase tracking-wider">Posts</div>
                  {feed
                    .filter((p) => p.body.toLowerCase().includes(cmdQuery.toLowerCase()) || p.topic.toLowerCase().includes(cmdQuery.toLowerCase()))
                    .slice(0, 8)
                    .map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          jumpToPost(p.id);
                          setShowCmdPalette(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-sm text-white truncate"
                      >
                        <span className="text-brand-blue font-bold mr-2">#{p.topic.slice(0, 14)}</span>
                        {p.body.slice(0, 60)}
                      </button>
                    ))}
                </>
              )}
            </div>
            <div className="border-t border-white/10 px-3 py-1.5 text-[10px] text-gray-500 flex items-center justify-between">
              <span>↑↓ navigate · Enter select · Esc close</span>
              <span>⌘K / / to open</span>
            </div>
          </div>
        </div>
      )}

      {/* Cycle 44 — First-15-seconds coachmark for brand-new guests */}
      {showCoachmark && (
        <div className="fixed inset-0 z-[10003] flex items-center justify-center p-4 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-gradient-to-br from-brand-blue/90 via-pro-violet/90 to-brand-blue/90 border border-brand-blue/40 p-5 shadow-2xl text-white animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🎯</span>
              <span className="text-sm font-bold text-amber-200">First XP — unlocked!</span>
            </div>
            <p className="text-xs text-gray-200 mb-3 leading-relaxed">
              Tap <span className="font-bold text-white">❤️</span> on any post, or press <span className="font-bold text-white">L</span>, to earn your first <span className="text-amber-400 font-bold">+20 XP</span> — it is <span className="font-bold text-white">2x Holiday Sprint</span> right now!
            </p>
            <button
              onClick={() => { setShowCoachmark(false); try { localStorage.setItem("teklrn-onboarded", "1"); } catch {} }}
              className="w-full rounded-full bg-white text-black text-xs font-bold py-2 hover:bg-amber-100 transition-colors"
            >
              Got it — lets go ⚡
            </button>
          </div>
        </div>
      )}

      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if ((e.target as HTMLElement).getAttribute("data-backdrop") === "true") setShowShortcuts(false);
          }}
        >
          <div className="backdrop-blur-sm bg-white/5 border border-white/10 rounded-2xl p-6 shadow-2xl max-w-lg w-full text-white animate-in fade-in slide-in-from-top-4 duration-300">
            <button
              onClick={() => setShowShortcuts(false)}
              className="absolute top-4 right-4 p-2 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Close shortcuts"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <div className="space-y-5">
              <h2 className="text-2xl font-bold tracking-tight">Keyboard Shortcuts</h2>
              <div className="space-y-3">
                {[
                  { keys: "j / k", label: "Move between posts" },
                  { keys: "l", label: "Like post" },
                  { keys: "b", label: "Bookmark post" },
                  { keys: "c", label: "Open comments" },
                  { keys: "/", label: "Search" },
                  { keys: "?", label: "Show this help" },
                ].map((s, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-brand-blue flex items-center justify-center rounded bg-white/10 border border-white/10 px-2 py-1 uppercase tracking-tighter text-[10px]">
                        {s.keys}
                      </span>
                      <span className="text-gray-300 text-sm">{s.label}</span>
                    </div>
                    <svg className="w-3 h-3 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 text-center mt-2">
                Dismiss with Esc, backdrop click, or press {"?"} again
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PWA install banner — Cycle 9 */}
      {isMobile && showPwaBanner && (
        <div className="fixed bottom-[90px] left-1/2 -translate-x-1/2 z-[9999] w-full max-w-xs p-0">
          <div className="bg-[#0b0b0d] border border-white/10 rounded-2xl p-4 shadow-2xl text-white animate-in slide-in-from-top-2 duration-300">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-brand-blue flex items-center justify-center text-xl">📲</div>
              <div className="flex-1 min-w-0">
                <h3 className="text-white font-bold text-sm">Install Teklrn Social</h3>
                <p className="text-xs text-gray-400 mt-1">Instant alerts &amp; offline reading — add to your home screen.</p>
              </div>
              <button
                onClick={() => { localStorage.setItem("teklrn-pwa-dismissed", "1"); setShowPwaBanner(false); }}
                className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-white"
                aria-label="Dismiss"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="mt-4">
              <button
                onClick={() => { localStorage.setItem("teklrn-pwa-dismissed", "1"); setShowPwaBanner(false); gain("share", "Installed PWA"); }}
                className="w-full rounded-full bg-brand-blue text-white text-xs font-bold py-2 hover:bg-brand-blueDark transition-colors"
              >
                Install — +100 XP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom navigation — Cycle 9 */}
      {isMobile && (
        <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9998] flex gap-1 rounded-2xl bg-[#0b0b0d]/90 border border-white/10 p-1.5 backdrop-blur-md shadow-2xl">
          {[
            { label: "Home", key: "foryou", icon: "⌂" },
            { label: "Explore", key: "explore", icon: "⌕" },
            { label: "Videos", key: "videos", icon: "▶" },
            { label: "Bookmarks", key: "saved", icon: "◑" },
            { label: "Profile", key: "profile", icon: "◍" },
          ].map((item) => {
            const active = item.key === "profile" ? !!user : tabMode === item.key;
            return (
              <button
                key={item.label}
                onClick={() => {
                  if (item.key === "profile") { if (!user) return openAuth("up"); showToast(`👋 ${meOr.name}`); }
                  else if (item.key === "explore") { setFeed((prev) => [...prev].sort(() => Math.random() - 0.5)); showToast("🔀 Shuffled — exploring"); }
                  else setTabMode(item.key as "foryou" | "videos" | "saved");
                }}
                className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-xs transition-colors ${
                  active
                    ? "bg-brand-blue text-white shadow-[0_0_12px_rgba(59,130,246,0.4)]"
                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="text-xs">{item.icon}</span>
                {item.key === "foryou" && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-red-500 border-2 border-[#0b0b0d] text-[8px] text-white font-bold flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
                <span className={active ? "font-bold" : "text-[10px]"}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Catch Me Up digest modal — Cycle 19 */}
      {showCatchMeUp && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4" onClick={() => setShowCatchMeUp(false)}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg rounded-2xl bg-gray-900 border border-white/10 p-6 shadow-2xl text-white" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowCatchMeUp(false)} className="absolute top-4 right-4 p-2 rounded-lg hover:bg-white/10">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <h3 className="text-lg font-bold mb-2">⚡ Catch Me Up in 30s</h3>
            <p className="text-xs text-gray-400 mb-4">The top stories right now — tech, AI, space, breaking.</p>
            <div className="space-y-3 mb-4">
              {trending.slice(0, 5).map((post) => (
                <div key={post.id} className="flex gap-2" onClick={() => { setShowCatchMeUp(false); jumpToPost(post.id); }}>
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-white/10 overflow-hidden flex items-center justify-center">
                    <img src={post.img || "https://picsum.photos/40/40"} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-gray-300 truncate">{post.topic}</div>
                    <div className="text-sm text-white truncate font-medium">{post.body.slice(0, 90)}</div>
                    <div className="flex items-center gap-1 text-[10px] text-gray-500 mt-1">
                      <span>{post.likeCount}</span> <span className="flame-pulse">🔥</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-brand-blue text-right">Go →</div>
                </div>
              ))}
            </div>
            <div className="mt-3 border-t border-white/10 pt-3 flex items-center justify-between">
              <span className="text-[10px] text-gray-500">{digestsUsedToday >= 1 && !pro ? "Daily digest used" : "1 free digest today"}</span>
              {!pro && (
                <button onClick={openCheckout} className="text-amber-400 text-xs font-bold hover:text-amber-300">Upgrade Pro for unlimited digests</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
