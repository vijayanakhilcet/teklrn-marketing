"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Avatar from "@/components/social/Avatar";
import Post, { type PostData } from "@/components/social/Post";
import SponsoredPost from "@/components/social/SponsoredPost";
import RealFeed from "@/components/social/RealFeed";
import { configured } from "@/lib/supabase";
import ProfileHeader from "@/components/social/ProfileHeader";
import AdSlot from "@/components/social/AdSlot";
import {
  defaultProfile,
  localEvents,
  personas,
  sponsors,
  topics,
  trending,
  worldEvents,
  type Profile,
} from "@/app/social/data";
import { captureLocation } from "@/app/social/geo";
import { resolveImage } from "@/app/social/images";

let nextId = 1;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

// Build a post from local area news (if we have a location) and the user's interests.
function makePost(profile: Profile): PostData {
  const local = profile.location?.city ? localEvents(profile.location.city) : [];
  const interest = worldEvents.filter((e) => profile.interests.includes(e.topic));
  const pool = [...(interest.length ? interest : worldEvents)];

  const useLocal = local.length > 0 && Math.random() < 0.4;
  const ev = useLocal ? pick(local) : pick(pool);
  return { id: nextId++, persona: pick(personas), topic: ev.topic, img: ev.img, text: ev.text, created: Date.now() };
}

function seed(profile: Profile, n: number): PostData[] {
  return Array.from({ length: n }, (_, i) => {
    const p = makePost(profile);
    p.created = Date.now() - (n - i) * 45000;
    return p;
  });
}

const STORE = "teklrn-social-profile";

export default function SocialFeed() {
  if (configured) return <RealFeed />;
  return <DemoFeed />;
}

function DemoFeed() {
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [posts, setPosts] = useState<PostData[]>(() => seed(defaultProfile, 12));
  const [pending, setPending] = useState<PostData[]>([]);
  const pendingRef = useRef(pending);
  const [now, setNow] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState("");
  const profileRef = useRef(profile);
  const autoRef = useRef(false);
  const [images, setImages] = useState<Record<string, string>>({});

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  // Resolve a real news image for each event (by its search phrase).
  useEffect(() => {
    let alive = true;
    const all = posts.concat(pending);
    const missing = Array.from(new Set(all.map((p) => p.img))).filter((t) => !images[t]);
    if (!missing.length) return;
    missing.forEach((q) => {
      resolveImage(q).then((url) => {
        if (alive && url) setImages((prev) => (prev[q] ? prev : { ...prev, [q]: url }));
      });
    });
    return () => {
      alive = false;
    };
  }, [posts, pending, images]);

  // Hydrate the captured profile (who the user is) from local storage.
  useEffect(() => {
    const saved = localStorage.getItem(STORE);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Profile;
        if (parsed && parsed.name) {
          setProfile(parsed);
          setPosts(seed(parsed, 12));
          setReady(true);
          return;
        }
      } catch {
        // ignore corrupt storage
      }
    }
    setShowSetup(true);
    setReady(true);
  }, []);

  // New events arrive into a buffer; the feed only updates when the user clicks.
  useEffect(() => {
    if (!ready || paused || showSetup) return;
    const add = setInterval(() => {
      setPending((prev) => {
        const batch = Array.from({ length: 2 }, () => makePost(profile));
        return [...batch, ...prev].slice(0, 60);
      });
      setNow(Date.now());
    }, 7000);
    return () => clearInterval(add);
  }, [paused, ready, profile, showSetup]);

  function flush() {
    const batch = pendingRef.current;
    if (!batch.length) return;
    setPosts((prev) => [...batch, ...prev].slice(0, 150));
    setPending([]);
    setNow(Date.now());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  function persist(next: Profile) {
    setProfile(next);
    localStorage.setItem(STORE, JSON.stringify(next));
    setPosts(seed(next, 12));
  }

  function toggle(topic: string) {
    const has = profile.interests.includes(topic);
    const interests = has ? profile.interests.filter((t) => t !== topic) : [...profile.interests, topic];
    persist({ ...profile, interests: interests.length ? interests : profile.interests });
  }

  async function detectLocation() {
    setLocating(true);
    setLocError("");
    try {
      const geo = await captureLocation();
      persist({ ...profileRef.current, location: geo });
    } catch (e) {
      setLocError(e instanceof Error ? e.message : "Could not get your location.");
    } finally {
      setLocating(false);
    }
  }

  // Automatically capture the user's location on first load if we don't have it.
  useEffect(() => {
    if (!ready || autoRef.current) return;
    autoRef.current = true;
    if (!profileRef.current.location) void detectLocation();
  }, [ready]);

  const loc = profile.location;
  const locLabel = loc?.city
    ? [loc.city, loc.region && loc.region !== loc.city ? loc.region : "", loc.country]
        .filter(Boolean)
        .join(", ")
    : "";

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
            {["Home", "Explore", "Notifications", "Bookmarks", "Profile"].map((item, i) => (
              <div
                key={item}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-full text-[15px] cursor-pointer transition-colors ${
                  i === 0 ? "text-white bg-white/10 font-semibold" : "text-gray-300 hover:bg-white/5"
                }`}
              >
                <span className="text-xl">{["⌂", "⌕", "◔", "◑", "◍"][i]}</span>
                {item}
              </div>
            ))}
            <div className="pt-3 px-3">
              <button onClick={() => setShowSetup(true)} className="flex items-center gap-2 text-left w-full hover:opacity-80 transition-opacity">
                <Avatar persona={profile} size={36} />
                <div className="min-w-0">
                  <div className="text-white text-sm font-semibold truncate">{profile.name}</div>
                  <div className="text-gray-500 text-xs truncate">{locLabel || `@${profile.handle}`}</div>
                </div>
              </button>
            </div>
          </div>
        </aside>

        {/* Feed */}
        <main className="border border-white/10 rounded-2xl overflow-hidden bg-[#0b0b0d]">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 sticky top-20 sm:top-24 bg-[#0b0b0d]/95 backdrop-blur z-30 social-sticky">
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">For you</h1>
              <p className="text-gray-500 text-xs">
                {loc?.city ? `Near ${loc.city}` : "World events"} · based on your interests
              </p>
            </div>
            <div className="flex items-center gap-2">
              {pending.length > 0 && (
                <button
                  onClick={flush}
                  className="flex items-center gap-1 text-xs font-semibold text-white bg-brand-blue rounded-full px-3 py-1 hover:bg-brand-blueDark transition-colors"
                  aria-label={`${pending.length} new posts`}
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 19V5m-6 6l6-6 6 6" /></svg>
                  {pending.length} new
                </button>
              )}
              <button
                onClick={() => setPaused((p) => !p)}
                className="flex items-center gap-2 text-xs text-gray-400 hover:text-white transition-colors border border-white/10 rounded-full px-3 py-1"
              >
                <span className={`w-2 h-2 rounded-full ${paused ? "bg-gray-500" : "bg-green-500 animate-pulse"}`} />
                {paused ? "Paused" : "Live"}
              </button>
            </div>
          </div>

          {/* Composer (simulated, as the logged-in user) */}
          <div className="flex gap-3 px-4 py-3 border-b border-white/10">
            <Avatar persona={profile} />
            <div className="flex-1">
              <div className="text-gray-500 text-[15px] py-2">What&apos;s happening?</div>
              <div className="flex justify-end">
                <div className="rounded-full bg-brand-blue text-white text-sm font-semibold px-5 py-1.5 opacity-50 cursor-not-allowed">
                  Post
                </div>
              </div>
            </div>
          </div>

          {posts.map((p, i) => (
            <Fragment key={p.id}>
              <Post post={p} now={now} user={profile} image={images[p.img]} />
              {(i + 1) % 7 === 0 && (
                <SponsoredPost sponsor={sponsors[Math.floor(i / 7) % sponsors.length]!} />
              )}
              {(i + 1) % 10 === 0 && <AdSlot />}
            </Fragment>
          ))}
        </main>

        {/* Right sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4 social-sticky">
            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-white font-bold text-base">Your profile</h2>
                <button onClick={() => setShowSetup(true)} className="text-brand-blue text-xs hover:underline">Edit</button>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Avatar persona={profile} size={40} />
                <div className="min-w-0">
                  <div className="text-white text-sm font-semibold truncate">{profile.name}</div>
                  <div className="text-gray-500 text-xs truncate">{locLabel || "Location off"}</div>
                </div>
              </div>
              <p className="text-gray-500 text-xs mt-3 mb-1">Interests</p>
              <div className="flex flex-wrap gap-2">
                {topics.map((t) => {
                  const on = profile.interests.includes(t);
                  return (
                    <button
                      key={t}
                      onClick={() => toggle(t)}
                      className={`text-xs rounded-full px-3 py-1 border transition-colors ${
                        on ? "bg-brand-blue/20 border-brand-blue text-white" : "border-white/15 text-gray-400 hover:border-white/30"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border border-brand-blue/40 rounded-2xl p-4 bg-gradient-to-br from-brand-blue/15 to-transparent">
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-base">Teklrn Social Pro</span>
                <span className="text-[10px] font-bold text-white bg-brand-blue rounded-full px-2 py-0.5">PRO</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-gray-300">
                <li>· Ad-free feed</li>
                <li>· Verified badge &amp; profile analytics</li>
                <li>· Priority local + world coverage</li>
              </ul>
              <a
                href="/billing?plan=pro"
                className="mt-3 block text-center rounded-full bg-brand-blue text-white text-sm font-semibold py-2 hover:bg-brand-blueDark transition-colors"
              >
                Subscribe — $10/mo
              </a>
            </div>

            <div className="border border-white/10 rounded-2xl p-4 bg-[#0b0b0d]">
              <h2 className="text-white font-bold text-base mb-3">Trending now</h2>
              <div className="space-y-3">
                {trending.map((t) => (
                  <div key={t.tag} className="cursor-pointer hover:bg-white/5 rounded-lg px-2 py-1 -mx-2 transition-colors">
                    <div className="text-gray-500 text-xs flex items-center gap-1">
                      {t.promoted ? (
                        <span className="text-[10px] font-bold text-brand-blue">Promoted</span>
                      ) : (
                        t.posts
                      )}
                    </div>
                    <div className="text-white text-sm font-semibold">{t.tag}</div>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-gray-600 text-xs px-2 leading-relaxed">
              Simulated live feed. Local news uses your captured location; topics use your interests.
            </p>
            <AdSlot format="vertical" />
          </div>
        </aside>
      </div>

      {/* Onboarding / profile capture */}
      {showSetup && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#0b0b0d] border border-white/10 rounded-2xl p-6">
            <h2 className="text-white text-xl font-bold">Welcome to Teklrn Social</h2>
            <p className="text-gray-400 text-sm mt-1">Tell us who you are to personalize your feed.</p>

            <label className="block text-gray-400 text-xs mt-5 mb-1">Name</label>
            <input
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              placeholder="Your name"
              className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
            />

            <p className="text-gray-400 text-xs mt-5 mb-2">Interests</p>
            <div className="flex flex-wrap gap-2">
              {topics.map((t) => {
                const on = profile.interests.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => toggle(t)}
                    className={`text-xs rounded-full px-3 py-1 border transition-colors ${
                      on ? "bg-brand-blue/20 border-brand-blue text-white" : "border-white/15 text-gray-400 hover:border-white/30"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <p className="text-gray-400 text-xs mt-5 mb-2">Location</p>
            <button
              onClick={detectLocation}
              disabled={locating}
              className="w-full rounded-lg border border-white/15 text-white px-3 py-2 text-sm hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              {locating ? "Locating..." : loc?.city ? `Update location (${loc.city})` : "Use my current location"}
            </button>
            {locLabel && <p className="text-green-400 text-xs mt-2">Detected: {locLabel}</p>}
            {locError && <p className="text-red-400 text-xs mt-2">{locError}</p>}

            <button
              onClick={() => {
                persist({ ...profile, name: profile.name.trim() || defaultProfile.name });
                setShowSetup(false);
              }}
              className="w-full mt-6 rounded-full bg-brand-blue text-white font-semibold py-2.5 hover:bg-brand-blueDark transition-colors"
            >
              Save &amp; view feed
            </button>
          </div>
        </div>
      )}
    </div>
  );
}