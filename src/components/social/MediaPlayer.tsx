"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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

  const play = useCallback(() => {
    if (isYouTube) {
      iframeRef.current?.contentWindow?.postMessage(
        '{"event":"command","func":"playVideo","args":""}',
        "*",
      );
    } else {
      videoRef.current?.play().catch(() => {});
    }
  }, [isYouTube]);

  const pause = useCallback(() => {
    if (isYouTube) {
      iframeRef.current?.contentWindow?.postMessage(
        '{"event":"command","func":"pauseVideo","args":""}',
        "*",
      );
    } else {
      videoRef.current?.pause();
    }
  }, [isYouTube]);

  // Register with IntersectionObserver for auto play/pause on scroll
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setMounted(true);
            play();
          } else {
            pause();
          }
        }
      },
      { rootMargin: "200px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [play, pause]);

  const outletLabel = (
    <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white uppercase">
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
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
      />
    </div>
  );
}
