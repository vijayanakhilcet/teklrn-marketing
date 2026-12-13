"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ProfileHeader from "@/components/social/ProfileHeader";
import AdSlot from "@/components/social/AdSlot";
import Avatar from "@/components/social/Avatar";
import AuthModal from "@/components/social/AuthModal";
import RealPost from "@/components/social/RealPost";
import { VideoProvider } from "@/components/social/VideoContext";
import { fetchLive } from "@/app/social/live";
import { type PostView, type Profile } from "@/lib/social-store";
import { topics } from "@/app/social/data";

type AuthUser = { id: string; email?: string; user_metadata?: { name?: string } };

// v3: v2 caches could hold posts with archive-matched videos attached.
const CACHE_PREFIX = "teklrn-social-cache-v3-";
const DEFAULT_KEY = "__default__";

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
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(posts.slice(0, 90)));
  } catch {}
}

// Primary feed source: the server-aggregated, edge-cached
// /api/social/live payload (one fast GET). Falls back to the full
// in-browser aggregation only if that endpoint is unavailable/empty.
async function fetchPostsFast(fresh = false): Promise<PostView[]> {
  try {
    const res = await fetch(fresh ? "/api/social/live?fresh=1" : "/api/social/live", {
      signal: AbortSignal.timeout(45000),
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.posts) && json.posts.length > 0) return json.posts as PostView[];
    }
  } catch {
    /* fall through to client aggregation */
  }
  return fetchLive();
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

export default function RealFeed() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [interests, setInterests] = useState<string[]>(loadInterests);
  const [activeKey, setActiveKey] = useState<string>(cacheKeyFor(loadInterests()));
  const [hashtagFilter, setHashtagFilter] = useState<string>("");
  const [feed, setFeed] = useState<PostView[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pendingPosts, setPendingPosts] = useState<PostView[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [text, setText] = useState("");
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"in" | "up">("in");
  const [showInterests, setShowInterests] = useState(false);

  const feedRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  // Latest-state mirrors for the background poll. The poll runs on a fixed
  // cadence and must never restart or repaint the feed just because state
  // changed (that caused visible flicker). Accumulated posts stay hidden
  // until the user clicks the banner, X-style.
  const feedStateRef = useRef<PostView[]>([]);
  const pendingStateRef = useRef<PostView[]>([]);
  const interestsRef = useRef<string[]>(interests);
  const activeKeyStateRef = useRef<string>(activeKey);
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

  function openAuth(mode: "in" | "up") {
    setAuthMode(mode);
    setShowAuth(true);
  }

  // Background poll: fetch fresh posts and silently accumulate new ones
  // into pendingPosts. The visible feed is NEVER touched here.
  const pollFresh = useCallback(async () => {
    try {
      const fresh = await fetchPostsFast();
      if (!fresh.length) return;
      const filtered = filterByInterests(fresh, interestsRef.current);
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
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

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

  const load = useCallback(async (forceFresh = false) => {
    try {
      const fresh = await fetchPostsFast(forceFresh);
      const filtered = filterByInterests(fresh, interests);
      saveCached(activeKey, filtered);
      if (filtered.length > 0) {
        setFeed(filtered);
        setPendingPosts([]);
      }
    } catch {
      /* ignore */
    } finally {
      setLoaded(true);
    }
  }, [interests, activeKey]);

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
    // Refresh immediately for the NEW selection (load() would close over
    // the previous interests), and cache the result under the new key.
    void (async () => {
      try {
        const fresh = await fetchPostsFast();
        const filtered = filterByInterests(fresh, next);
        saveCached(key, filtered);
        if (filtered.length > 0) {
          setFeed(filtered);
          setPendingPosts([]);
        }
        setLoaded(true);
      } catch {
        /* keep cached paint */
      }
    })();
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
    setFeed((prev) => [...pendingPosts, ...prev].slice(0, 90));
    setPendingPosts([]);
    setHashtagFilter("");
    requestAnimationFrame(() => {
      feedRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !user) return;
    setText("");
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      await fetch(`${baseUrl}/api/social/create-post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ author: user.id, body, topic: "World", img: "" }),
      });
      await load(true);
    } catch {
      setText(body);
    }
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
    if (!user) return openAuth("in");
    patch(pv.id, (p) => ({ ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) }));
    if (pv.id.startsWith("live-")) return;
    await interact(pv.id, "like");
  }

  async function onRepost(pv: PostView) {
    if (!user) return openAuth("in");
    patch(pv.id, (p) => ({ ...p, reposted: !p.reposted, repostCount: p.repostCount + (p.reposted ? -1 : 1) }));
    if (pv.id.startsWith("live-")) return;
    await interact(pv.id, "repost");
  }

  async function onComment(pv: PostView, body: string) {
    if (!user) return openAuth("in");
    patch(pv.id, (p) => ({ ...p, commentCount: p.commentCount + 1 }));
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
    if (authorId.startsWith("bot-")) return;
    await interact("", "follow", { targetId: authorId });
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

  const baseFeed = hashtagFilter ? filterByHashtag(feed, hashtagFilter) : feed;
  // Text-only posts are shown as-is; a post only renders a video when it
  // carries its own (pv.video), never a stock/search clip.
  const visibleFeed = baseFeed;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-24 pb-6">
      <ProfileHeader />
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_300px] gap-6">
        {/* Left nav */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-1">
            <div className="flex items-center gap-2 px-3 py-2 mb-2">
              <img src="/2.2.png" alt="Teklrn" className="w-8 h-8 object-contain rounded-full p-[12%]" />
              <span className="text-white font-bold text-lg tracking-tight">Teklrn Social</span>
            </div>
            {["Home", "Explore", "Notifications", "Bookmarks", "Profile"].map((item, i) => (
              <div key={item} className={`flex items-center gap-3 px-3 py-2.5 rounded-full text-[15px] cursor-pointer transition-colors ${i === 0 ? "text-white bg-white/10 font-semibold" : "text-gray-300 hover:bg-white/5"}`}>
                <span className="text-xl">{["⌂", "⌕", "◔", "◑", "◍"][i]}</span>
                {item}
              </div>
            ))}
          </div>
        </aside>

        {/* Feed */}
        <main className="border border-white/10 rounded-2xl overflow-hidden bg-[#0b0b0d]">
          <div className="px-4 py-3 border-b border-white/10 sticky top-20 sm:top-24 bg-[#0b0b0d]/95 backdrop-blur z-30">
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">Home</h1>
              <p className="text-gray-500 text-xs">Real people, real discussions</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowInterests((s) => !s)}
                className="flex items-center gap-1.5 text-xs font-medium text-brand-blue hover:text-brand-blue border border-brand-blue/30 rounded-full px-3 py-1.5 transition-colors"
                aria-label="Edit interests"
                title="Edit interests"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
                <span>Interests</span>
              </button>
              {user ? (
                <button onClick={signOut} className="text-xs text-gray-400 hover:text-white border border-white/10 rounded-full px-3 py-1 transition-colors">
                  Sign out
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button onClick={() => openAuth("in")} className="text-xs text-gray-300 hover:text-white border border-white/15 rounded-full px-3 py-1 transition-colors">
                    Sign in
                  </button>
                  <button onClick={() => openAuth("up")} className="text-xs font-semibold text-white bg-brand-blue rounded-full px-3 py-1 hover:bg-brand-blueDark transition-colors">
                    Sign up
                  </button>
                </div>
              )}
            </div>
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

          {/* Composer */}
          {user ? (
            <form onSubmit={submit} className="flex gap-3 px-4 py-3 border-b border-white/10">
              <Avatar persona={{ name: meOr.name, handle: meOr.username ?? "me", from: meOr.from_color, to: meOr.to_color }} />
              <div className="flex-1">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="What's happening?"
                  className="w-full bg-transparent text-gray-100 placeholder-gray-500 py-2 text-[15px] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button type="submit" disabled={!text.trim()} className="rounded-full bg-brand-blue text-white text-sm font-semibold px-5 py-1.5 hover:bg-brand-blueDark transition-colors disabled:opacity-40">
                    Post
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
          <div className="relative mt-1">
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
                  <p className="text-gray-500 text-sm">No posts yet. Tap Interests to select topics.</p>
                </div>
              )
            ) : (
              <div ref={feedRef} className="mt-1">
                <VideoProvider>
                  {visibleFeed.map((pv, i) => {
                    return (
                      <div key={pv.id} ref={i === visibleFeed.length - 1 ? feedRef : undefined}>
                        <RealPost
                          pv={pv}
                          me={meOr}
                          following={following.has(pv.author?.id ?? "")}
                          onHashtagClick={onHashtagClick}
                          onLike={() => onLike(pv)}
                          onRepost={() => onRepost(pv)}
                          onComment={(body) => onComment(pv, body)}
                          onFollow={() => onFollow(pv.author?.id ?? "")}
                        />
                        {(i + 1) % 10 === 0 && <AdSlot />}
                      </div>
                    );
                  })}
                </VideoProvider>
              </div>
            )}
          </div>
        </main>

        {/* Right sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            {user ? (
              <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
                <div className="flex items-center gap-2">
                  <Avatar persona={{ name: meOr.name, handle: meOr.username ?? "me", from: meOr.from_color, to: meOr.to_color }} size={40} />
                  <div className="min-w-0">
                    <div className="text-white text-sm font-semibold truncate">{meOr.name}</div>
                    <div className="text-gray-500 text-xs truncate">@{meOr.username ?? meOr.id?.slice(0, 6) ?? ""}</div>
                  </div>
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

            <div className="border border-brand-blue/40 rounded-2xl p-4 bg-gradient-to-br from-brand-blue/15 to-transparent">
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-base">Teklrn Social Pro</span>
                <span className="text-[10px] font-bold text-white bg-brand-blue rounded-full px-2 py-0.5">PRO</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-gray-300">
                <li>· Ad-free feed</li>
                <li>· Verified badge &amp; analytics</li>
              </ul>
              <a href="/billing?plan=pro" className="mt-3 block text-center rounded-full bg-brand-blue text-white text-sm font-semibold py-2 hover:bg-brand-blueDark transition-colors">
                Subscribe — $10/mo
              </a>
            </div>

            <AdSlot format="vertical" />
          </div>
        </aside>
      </div>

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

      {showAuth && <AuthModal initialMode={authMode} onClose={() => setShowAuth(false)} />}
    </div>
  );
}
