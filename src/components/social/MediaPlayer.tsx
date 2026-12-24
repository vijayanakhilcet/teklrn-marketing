"use client";

import { useEffect, useRef, useState } from "react";

type MediaPlayerProps = {
  src: string;
  className?: string;
};

// ---------------------------------------------------------------------------
// Single-focus playback manager.
//
// ONE shared IntersectionObserver watches every mounted player. The player
// with the largest visible fraction at/above FOCUS_RATIO becomes active and
// plays immediately; every other player pauses. Hysteresis (KEEP_RATIO +
// switch margin) prevents flapping while scrolling. Nothing plays before
// it is (nearly) on screen, and at most one video is ever playing.
// ---------------------------------------------------------------------------

type PlayerEntry = {
  id: number;
  el: HTMLElement;
  play: () => void;
  pause: () => void;
  ratio: number;
};

const FOCUS_RATIO = 0.35;
const KEEP_RATIO = 0.2;
const SWITCH_MARGIN = 0.15;

const entries = new Map<number, PlayerEntry>();
let observer: IntersectionObserver | null = null;
let activeId: number | null = null;
let nextPlayerId = 1;

type TaggedElement = HTMLElement & { __playerId?: number };

function decideFocus() {
  const holder: { best: PlayerEntry | null } = { best: null };
  entries.forEach((e) => {
    const cur = holder.best;
    if (e.ratio >= FOCUS_RATIO && (!cur || e.ratio > cur.ratio)) holder.best = e;
  });
  const bestEntry = holder.best;
  const active = activeId != null ? entries.get(activeId) : undefined;
  let chosen: PlayerEntry | null = bestEntry;
  if (active && active.ratio >= KEEP_RATIO) {
    if (!bestEntry || bestEntry.id === active.id || bestEntry.ratio <= active.ratio + SWITCH_MARGIN) {
      chosen = active;
    }
  }

  const chosenId = chosen ? chosen.id : null;
  if (chosenId !== activeId) {
    if (active) active.pause();
    activeId = chosenId;
    if (chosen) { try { chosen.play(); } catch {} }
  }

  // Exclusivity: silence everything else (covers manual starts too).
  if (activeId != null) {
    entries.forEach((e) => {
      if (e.id !== activeId) e.pause();
    });
  }
}

function ensureObserver() {
  if (observer || typeof IntersectionObserver === "undefined") return;
  observer = new IntersectionObserver(
    (records) => {
      for (const r of records) {
        const id = (r.target as TaggedElement).__playerId;
        if (id == null) continue;
        const entry = entries.get(id);
        if (entry) entry.ratio = r.intersectionRatio;
      }
      decideFocus();
    },
    { threshold: [0, 0.15, 0.35, 0.55, 0.75, 1] },
  );
}

function registerPlayer(el: HTMLElement, play: () => void, pause: () => void): number {
  const id = nextPlayerId++;
  entries.set(id, { id, el, play, pause, ratio: 0 });
  (el as TaggedElement).__playerId = id;
  ensureObserver();
  observer?.observe(el);
  return id;
}

function unregisterPlayer(id: number) {
  const entry = entries.get(id);
  if (!entry) return;
  entry.pause();
  observer?.unobserve(entry.el);
  entries.delete(id);
  if (activeId === id) {
    activeId = null;
    decideFocus();
  }
  if (entries.size === 0 && observer) {
    observer.disconnect();
    observer = null;
  }
}

// ---------------------------------------------------------------------------

export default function MediaPlayer({ src, className }: MediaPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const watchedRef = useRef(false);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => {
      if (!watchedRef.current && v.currentTime >= 5) {
        watchedRef.current = true;
        window.dispatchEvent(new CustomEvent("video:watched", { detail: { src } }));
      }
    };
    v.addEventListener("timeupdate", onTime);
    return () => v.removeEventListener("timeupdate", onTime);
  }, [src]);
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);

  const isYouTube =
    src.includes("youtube.com/embed") ||
    src.includes("youtube-nocookie.com/embed") ||
    src.includes("youtu.be") ||
    src.includes("youtube.com/watch") ||
    src.includes("youtube.com/shorts");
  const isVimeo = src.includes("player.vimeo.com");
  const isDaily = src.includes("dailymotion.com/embed") && src.includes("/embed/");
  // News articles embed videos via YouTube, Vimeo, or Dailymotion players —
  // those render as iframes; everything else is a direct media file.
  const isEmbed = isYouTube || isVimeo || isDaily;

  // Mount the real player as the post approaches the viewport (240px ahead
  // of being seen), so playback can start the instant it scrolls into focus.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (records) => {
        if (records.some((e) => e.isIntersecting)) setMounted(true);
      },
      { rootMargin: "240px 0px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Post-command helpers. YouTube requires enablejsapi=1 on the embed for
  // these to take effect (see embedSrc below); playback starts muted so
  // browser autoplay policies allow scroll-triggered play.
  const postYouTube = (func: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      `{"event":"command","func":"${func}","args":""}`,
      "*",
    );
  };
  const postVimeo = (method: string) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ method }), "*");
  };

  const playVideo = () => {
    if (isYouTube) {
      postYouTube("mute");
      postYouTube("playVideo");
      setPlaying(true);
    } else if (isVimeo) {
      postVimeo("play");
      setPlaying(true);
    } else if (!isDaily) {
      const v = videoRef.current;
      if (v) {
        // Set muted through the ref: React does not reliably apply the
        // muted attribute, and unmuted play() gets rejected by browsers.
        v.muted = true;
        v.preload = "auto";
        v.play().catch(() => setPlaying(false));
        setPlaying(true);
      }
    }
  };
  const pauseVideo = () => {
    if (isYouTube) {
      postYouTube("pauseVideo");
    } else if (isVimeo) {
      postVimeo("pause");
    } else if (!isDaily) {
      videoRef.current?.pause();
    }
    setPlaying(false);
  };
  const toggleVideo = () => {
    if (isDaily) return;
    if (playing) pauseVideo();
    else playVideo();
  };

  // Register with the focus manager once the player element exists. The
  // manager decides when this player may play (only when it is the one in
  // focus) and pauses it otherwise.
  useEffect(() => {
    if (!mounted) return;
    const el = containerRef.current;
    if (!el) return;
    setPlaying(false);

    const id = registerPlayer(el, playVideo, pauseVideo);
    const iframe = iframeRef.current;
    const onLoad = () => {
      if (activeId === id) { try { playVideo(); } catch {} }
    };
    iframe?.addEventListener("load", onLoad);

    return () => {
      iframe?.removeEventListener("load", onLoad);
      unregisterPlayer(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, src, isYouTube, isVimeo, isDaily]);

  const outletLabel = (
    <span className="pointer-events-none absolute top-2 left-2 z-10 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white uppercase">
      Video
    </span>
  );

  const baseClasses = `relative w-full aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black ${className ?? ""}`;

  if (!mounted) {
    return (
      <div ref={containerRef} className={baseClasses}>
        {outletLabel}
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <svg className="h-10 w-10 text-white/70" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      </div>
    );
  }

  if (isEmbed) {
    // No player chrome and no brand identity: hide controls/branding,
    // related videos, annotations and keyboard shortcuts, loop the
    // video, and serve YouTube from the nocookie host. Playback is driven
    // by scroll focus (the manager above) via the JS API (enablejsapi=1,
    // muted so autoplay is allowed). The transparent overlay above the
    // iframe intercepts every click, so the platform logo/title/end-screen
    // links inside the embed can never be clicked through to YouTube,
    // Vimeo or Dailymotion; clicking instead toggles play/pause locally.
    let embedSrc = src;
    if (isYouTube) {
      const ytId =
        src.match(/embed\/([\w-]+)/)?.[1] ??
        src.match(/youtu\.be\/([\w-]+)/)?.[1] ??
        src.match(/[?&]v=([\w-]+)/)?.[1] ??
        src.match(/shorts\/([\w-]+)/)?.[1] ??
        "";
      // Kanonen: always the privacy/nocookie host, built from the bare ID
      // so no upstream tracking or branding params leak through.
      const base = ytId
        ? `https://www.youtube-nocookie.com/embed/${ytId}`
        : src.replace("www.youtube.com", "www.youtube-nocookie.com").replace("youtube.com", "youtube-nocookie.com");
      const sep = base.includes("?") ? "&" : "?";
      embedSrc = ytId
        ? `${base}${sep}autoplay=0&controls=1&modestbranding=1&rel=0&showinfo=0&iv_load_policy=3&disablekb=0&fs=1&playsinline=1&loop=1&enablejsapi=1&mute=0&cc_load_policy=0&playlist=${ytId}`
        : `${base}${sep}autoplay=0&controls=1&modestbranding=1&rel=0&showinfo=0&iv_load_policy=3&disablekb=0&fs=1&playsinline=1&loop=1&enablejsapi=1&mute=0`;
    } else if (isVimeo) {
      const sep = src.includes("?") ? "&" : "?";
      embedSrc = `${src}${sep}controls=1&loop=1&title=0&byline=0&portrait=0`;
    } else if (isDaily) {
      const sep = src.includes("?") ? "&" : "?";
      embedSrc = `${src}${sep}controls=1&loop=1`;
    }
    return (
      <div ref={containerRef} className={baseClasses}>
        {outletLabel}
        <iframe
          ref={iframeRef}
          src={embedSrc}
          title="Post video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          className="h-full w-full"
          style={{ border: "none" }}
          loading="lazy"
        />
        <div
          role="button"
          tabIndex={0}
          aria-label={playing ? "Pause video" : "Play video"}
          onClick={toggleVideo}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleVideo();
            }
          }}
          className={`absolute inset-0 z-20 flex items-center justify-center ${isDaily ? "cursor-default" : "cursor-pointer"}`}
        >
          {!playing && !isDaily && (
            <span className="pointer-events-none flex h-16 w-16 items-center justify-center rounded-full bg-black/55">
              <svg className="h-9 w-9 translate-x-0.5 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={baseClasses}>
      {outletLabel}
      <video
        ref={videoRef}
        src={src}
        muted
        loop
        playsInline
        controls
        preload="metadata"
        className="h-full w-full object-contain"
      />
    </div>
  );
}
