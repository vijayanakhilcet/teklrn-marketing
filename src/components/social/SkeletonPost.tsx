"use client";

import { useEffect } from "react";

export default function SkeletonPost() {
  useEffect(() => {
    const t = setInterval(() => {}, 1500);
    return () => clearInterval(t);
  }, []);

  return (
    <article className="flex gap-3 px-4 py-3 border-b border-white/10 bg-white/5 animate-pulse">
      {/* Avatar skeleton */}
      <div className="w-10 h-10 rounded-full bg-white/10 flex-shrink-0" />

      <div className="flex-1 min-w-0 space-y-2">
        {/* Header skeleton */}
        <div className="flex items-center gap-2">
          <div className="h-3 w-24 bg-white/10 rounded" />
          <div className="h-3 w-12 bg-white/10 rounded" />
          <div className="ml-auto h-3 w-20 bg-white/10 rounded" />
        </div>

        {/* Body text skeleton */}
        <div className="space-y-2">
          <div className="h-4 w-3/4 bg-white/10 rounded" />
          <div className="h-4 w-full bg-white/10 rounded" />
          <div className="h-4 w-1/2 bg-white/10 rounded" />
        </div>

        {/* Media skeleton */}
        <div className="h-64 w-full bg-white/5 rounded-2xl border border-white/10 overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/5 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-8 w-8 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
          </div>
        </div>

        {/* Action bar skeleton */}
        <div className="flex items-center gap-4 mt-2 max-w-xs">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-6 w-12 bg-white/10 rounded-full" />
          ))}
        </div>
      </div>
    </article>
  );
}
