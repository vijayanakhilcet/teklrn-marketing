"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProfileHeader from "@/components/social/ProfileHeader";
import AdSlot from "@/components/social/AdSlot";
import Avatar from "@/components/social/Avatar";
import AuthModal from "@/components/social/AuthModal";
import RealPost from "@/components/social/RealPost";
import { resolveImage } from "@/app/social/images";
import { VideoProvider } from "@/components/social/VideoContext";
import { fetchLive } from "@/app/social/live";
import {
  type PostView,
  type Profile,
} from "@/lib/social-store";

type AuthUser = { id: string; email?: string; user_metadata?: { name?: string } };

export default function RealFeed() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostView[]>([]);
  const [live, setLive] = useState<PostView[]>([]);
  const [newPosts, setNewPosts] = useState(0);
  const feedRef = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [text, setText] = useState("");
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"in" | "up">("in");
  const [loading, setLoading] = useState(true);

  function openAuth(mode: "in" | "up") {
    setAuthMode(mode);
    setShowAuth(true);
  }

  // Auth state - use API route instead of direct Supabase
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
    
    // Listen for storage changes (login/logout in other tabs)
    const handleStorage = () => checkAuth();
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Load my profile + follows when signed in. Create the profile if missing
  // (e.g. accounts created before the signup trigger existed).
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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const uid = user?.id ?? "";
      const res = await fetch(`${baseUrl}/api/social/posts${uid ? `?uid=${uid}` : ""}`, { next: { revalidate: 60 } });
      if (res.ok) {
        const json = await res.json();
        if (json.posts) setPosts(json.posts);
      }
    } catch {
      /* ignore */
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  // Continuously pull the latest news and merge fresh posts at the top.
  useEffect(() => {
    let stopped = false;
    const pull = async () => {
      try {
        const fresh = await fetchLive();
        if (stopped || !fresh.length) return;
        setLive((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const add = fresh.filter((p) => !seen.has(p.id));
          if (add.length) setNewPosts((n) => n + add.length);
          return [...add, ...prev].slice(0, 24);
        });
      } catch {
        /* keep existing */
      }
    };
    pull();
    const timer = setInterval(pull, 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  function scrollToNew() {
    feedRef.current?.scrollIntoView({ behavior: "smooth" });
    setNewPosts(0);
  }

  const feed = useMemo(() => [...live, ...posts], [live, posts]);

  // Resolve each post's image phrase to a real URL (skip http URLs & videos).
  const [images, setImages] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const pv of posts) {
        const key = pv.img;
        if (!key || key.startsWith("http")) continue;
        if (images[key]) {
          next[key] = images[key];
          continue;
        }
        try {
          next[key] = await resolveImage(key);
        } catch {
          /* ignore */
        }
      }
      if (!cancelled && Object.keys(next).length) setImages((prev) => ({ ...prev, ...next }));
    })();
    return () => {
      cancelled = true;
    };
  }, [posts, images]);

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
      await load();
    } catch {
      setText(body);
    }
  }

  function patch(id: string, fn: (p: PostView) => PostView) {
    setPosts((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
    setLive((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-24 pb-6">
      <ProfileHeader />
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_300px] gap-6">
        {/* Left nav */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-1">
            <div className="flex items-center gap-2 px-3 py-2 mb-2">
              <img src="/2.2.png" alt="Teklrn" className="w-8 h-8 object-contain" />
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
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 sticky top-20 sm:top-24 bg-[#0b0b0d]/95 backdrop-blur z-30">
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">Home</h1>
              <p className="text-gray-500 text-xs">Real people, real discussions</p>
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
                <button onClick={() => openAuth("up")} className="text-xs font-semibold text-white bg-brand-blue rounded-full px-3 py-1 hover:bg-brand-blueDark transition-colors">
                  Sign up
                </button>
              </div>
            )}
          </div>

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
          ) : (
            <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-white/10 bg-brand-blue/5">
              <p className="text-gray-300 text-sm">Sign in to post, comment, like, and follow.</p>
              <div className="flex items-center gap-2">
                <button onClick={() => openAuth("in")} className="rounded-full border border-white/20 text-white text-sm font-semibold px-4 py-1.5 hover:bg-white/10 transition-colors">
                  Sign in
                </button>
                <button onClick={() => openAuth("up")} className="rounded-full bg-brand-blue text-white text-sm font-semibold px-5 py-1.5 hover:bg-brand-blueDark transition-colors">
                  Sign up
                </button>
              </div>
            </div>
          )}

          {loading && feed.length === 0 ? (
            <p className="text-gray-500 text-sm px-4 py-6">Loading posts...</p>
          ) : feed.length === 0 ? (
            <p className="text-gray-500 text-sm px-4 py-6">No posts yet. Be the first to post.</p>
          ) : (
            <>
              {newPosts > 0 && (
                <button
                  onClick={scrollToNew}
                  className="mx-4 mt-2 mb-4 px-4 py-2 rounded-full bg-brand-blue text-white text-sm font-semibold shadow-lg hover:bg-brand-blueDark transition-colors flex items-center gap-2 mx-auto"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>
                  {newPosts} new post{newPosts > 1 ? "s" : ""} — tap to view
                </button>
              )}
              <div ref={feedRef} className="mt-1">
                <VideoProvider>
                  {feed.map((pv, i) => {
                    const meta = (pv as PostView & { _meta?: { outlet: string; videoEmbed?: string; sourceLink: string } })._meta;
                    const videoUrl = meta?.videoEmbed;
                    const imgSrc = pv.img?.startsWith("http") ? pv.img : (pv.img ? images[pv.img] : "");
                    return (
                      <div key={pv.id}>
                        <RealPost
                          pv={pv}
                          me={meOr}
                          following={following.has(pv.author?.id ?? "")}
                          image={imgSrc}
                          video={videoUrl}
                          outlet={meta?.outlet}
                          pid={pv.id}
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
            </>
          )}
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

      {showAuth && <AuthModal initialMode={authMode} onClose={() => setShowAuth(false)} />}
    </div>
  );
}