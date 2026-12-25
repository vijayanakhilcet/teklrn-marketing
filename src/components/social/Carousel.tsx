"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type CarouselProps = {
  images: string[];
  topic?: string;
  className?: string;
};

export default function Carousel({ images, topic, className }: CarouselProps) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [dragHintShown, setDragHintShown] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Stock fallback images per topic (matches src/app/social/images.ts STOCK_IMAGES keys)
  const STOCK: Record<string, string[]> = {
    AI: ["https://images.unsplash.com/photo-1677442136019-21780ecad995?w=1600&q=80", "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=1600&q=80"],
    Tech: ["https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=1600&q=80", "https://images.unsplash.com/photo-1531297474446-d79d4e9c175d?w=1600&q=80"],
    Science: ["https://images.unsplash.com/photo-1531992838007-3bd11e5ec7d5?w=1600&q=80", "https://images.unsplash.com/photo-1532384343378-39c939f8e4b3?w=1600&q=80"],
    Space: ["https://images.unsplash.com/photo-1534428454301-7d2d99044649?w=1600&q=80", "https://images.unsplash.com/photo-1462331940025-496dfbf57554?w=1600&q=80"],
    Finance: ["https://images.unsplash.com/photo-1611974810028-a9489345e86f?w=1600&q=80", "https://images.unsplash.com/photo-1556740734-927190a96554?w=1600&q=80"],
    Sports: ["https://images.unsplash.com/photo-1526504100236-325379570f63?w=1600&q=80", "https://images.unsplash.com/photo-1551608214-aa0d39a201c5?w=1600&q=80"],
    Gaming: ["https://images.unsplash.com/photo-1550745166-5bc09b2981d1?w=1600&q=80", "https://images.unsplash.com/photo-1542751371-adc38447a08f?w=1600&q=80"],
    Music: ["https://images.unsplash.com/photo-1514525990743-26859979f363?w=1600&q=80", "https://images.unsplash.com/photo-1493224554174-65bf7699a725?w=1600&q=80"],
    Climate: ["https://images.unsplash.com/photo-1532897614387-02c8553c2934?w=1600&q=80", "https://images.unsplash.com/photo-1518387810885-8b91383eb8f7?w=1600&q=80"],
    World: ["https://images.unsplash.com/photo-1518484869987-030065968e6f?w=1600&q=80", "https://images.unsplash.com/photo-1517694712252-126c66537067?w=1600&q=80"],
    Social: ["https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=1600&q=80", "https://images.unsplash.com/photo-1633434703518-66282fa0e6f6?w=1600&q=80"],
    Local: ["https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1600&q=80", "https://images.unsplash.com/photo-1544965656-p0444813900f?w=1600&q=80"],
  };

  const fallbackImg = STOCK[topic ?? "World"]?.[Math.floor(Math.random() * 2)] ?? STOCK.World[0];

  const activeImg = images.filter((_, i) => !failed.has(i));
  const current = activeImg.length ? images[index % activeImg.length] : fallbackImg;

  const next = useCallback(() => {
    setIndex((prev) => (prev + 1) % Math.max(activeImg.length, 1));
  }, [activeImg.length]);

  const prev = useCallback(() => {
    setIndex((prev) => (prev - 1 + Math.max(activeImg.length, 1)) % Math.max(activeImg.length, 1));
  }, [activeImg.length]);

  const handleImgError = useCallback(() => {
    setFailed((prev) => new Set([...prev, index]));
    // advance to next image so we never show a broken frame
    setIndex((p) => (p + 1) % Math.max(images.length, 1));
  }, [index, images.length]);

  // Hide drag hint after a few seconds so it doesn't linger
  useEffect(() => {
    if (images.length <= 1) { setDragHintShown(false); return; }
    const t = setTimeout(() => setDragHintShown(false), 4000);
    return () => clearTimeout(t);
  }, [images.length]);

  // Handle touch swipe
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleTouchStart = (e: TouchEvent) => {
      setTouchStart(e.touches[0].clientX);
      setTouchEnd(null);
    };

    const handleTouchMove = (e: TouchEvent) => {
      setTouchEnd(e.touches[0].clientX);
    };

    const handleTouchEnd = () => {
      if (!touchStart || !touchEnd) return;
      const diff = touchStart - touchEnd;
      if (Math.abs(diff) > 50) {
        if (diff > 0) next();
        else prev();
      }
      setTouchStart(null);
      setTouchEnd(null);
    };

    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: true });
    el.addEventListener("touchend", handleTouchEnd);
    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
    };
  }, [touchStart, touchEnd, next, prev]);

  if (images.length === 0) return null;
  if (images.length === 1) {
    return (
      <div ref={containerRef} className={`relative w-full aspect-video bg-black overflow-hidden rounded-2xl border border-white/10 ${className ?? ""}`}>
        <img
          src={current}
          alt="Post media"
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          onError={handleImgError}
        />
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative w-full aspect-video bg-black overflow-hidden rounded-2xl border border-white/10 ${className ?? ""}`}>
      {/* Current image */}
      <div className="w-full h-full overflow-hidden">
        <img
          src={current}
          alt="Post media"
          className="w-full h-full object-cover transition-opacity duration-300"
          loading="lazy"
          decoding="async"
          onError={handleImgError}
        />
      </div>

      {/* Creative drag/swipe hint (replaces dots + arrows) */}
      {dragHintShown && (
        <div
          className="absolute inset-x-0 bottom-4 flex flex-col items-center justify-end gap-1 pointer-events-none z-10"
          style={{ opacity: dragHintShown ? 1 : 0, transition: "opacity 600ms ease" }}
        >
          <div className="flex items-center gap-2 rounded-full bg-black/55 backdrop-blur px-3 py-1.5 border border-white/20">
            <span className="text-[10px] font-bold text-white tracking-wide">Drag ← →</span>
            <span className="w-2 h-2 rounded-full bg-brand-blue shadow-[0_0_8px_rgba(59,130,246,0.8)]" />
            <span className="text-[10px] text-gray-300">{images.length - 1} more images</span>
          </div>
          {/* Subtle grabber handle */}
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="w-1 h-4 rounded-full bg-white/30 animate-bounce" style={{ animationDelay: `${i * 100}ms` }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
