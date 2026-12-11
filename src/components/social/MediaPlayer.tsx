"use client";

import { useEffect, useRef, useState } from "react";

type MediaPlayerProps = {
  src: string;
  className?: string;
};

export default function MediaPlayer({ src, className }: MediaPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const isYouTube = src.includes("youtube.com/embed") || src.includes("youtu.be");
  // News articles embed videos via YouTube, Vimeo, or Dailymotion players —
  // those render as iframes; everything else is a direct media file.
  const isEmbed =
    isYouTube ||
    src.includes("player.vimeo.com") ||
    (src.includes("dailymotion.com/embed") && src.includes("/embed/"));

  // Mount the player as the post approaches the viewport (saves bandwidth
  // for far-below posts). Note: do NOT call play() here — the <video> only
  // enters the DOM after `mounted` flips, so the effect below plays it.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setMounted(true);
      },
      { rootMargin: "240px 0px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Once the <video> exists in the DOM, start muted autoplay (allowed by
  // browsers; the user can unmute via the native controls). Setting muted
  // through the ref works around React not reliably applying the muted
  // attribute, which would otherwise make autoplay get rejected.
  useEffect(() => {
    if (!mounted) return;
  if (isEmbed) {
      iframeRef.current?.addEventListener("load", () => {
        iframeRef.current?.contentWindow?.postMessage(
          '{"event":"command","func":"playVideo","args":""}',
          "*",
        );
      });
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, [mounted, isEmbed, isYouTube, src]);

  // Pause when scrolled far away (element stays mounted; cheap to keep).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || isEmbed) return;
    const io = new IntersectionObserver(
      (entries) => {
        const v = videoRef.current;
        if (!v) return;
        if (entries.some((e) => e.isIntersecting)) {
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isEmbed]);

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

  if (isYouTube) {
    return (
      <div ref={containerRef} className={baseClasses}>
        {outletLabel}
        <iframe
          ref={iframeRef}
          src={src}
          title="Post video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="h-full w-full"
          style={{ border: "none" }}
        />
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
        controls
        playsInline
        preload="auto"
        className="h-full w-full object-contain"
      />
    </div>
  );
}
