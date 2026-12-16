"use client";

export default function SkeletonPost() {
  return (
    <article className="px-4 py-3 border-b border-white/10 bg-white/[0.02] animate-pulse">
      <div className="flex gap-3 relative">
        <div className="shrink-0">
          <div className="w-10 h-10 rounded-full bg-white/10" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="h-3 w-3/4 rounded bg-white/10 mb-1.5" />
          <div className="h-3 w-1/2 rounded bg-white/10 mb-2" />
          <div className="h-3 w-1/2 rounded bg-white/10 mb-3" />
          {/* Media placeholder */}
          <div className="w-full aspect-video bg-white/5 rounded-2xl border border-white/10 mb-3" />
          {/* Action bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="h-4 w-1/3 rounded bg-white/10" />
            <div className="h-4 w-1/4 rounded bg-white/10" />
            <div className="h-4 w-1/5 rounded bg-white/10" />
          </div>
        </div>
      </div>
    </article>
  );
}
