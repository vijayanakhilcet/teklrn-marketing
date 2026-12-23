"use client";

import { useState } from "react";

export default function ProfileHeader() {
  const [pulse, setPulse] = useState(false);

  function handleClick() {
    setPulse(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => setPulse(false), 700);
  }

  return (
    <header className="mb-4">
      <button
        type="button"
        onClick={handleClick}
        aria-label="Teklrn Social — scroll to top and refresh"
        className="group w-full flex items-center justify-between gap-3 rounded-2xl border border-sky-500/20 bg-gradient-to-r from-sky-500/10 via-white/[0.02] to-transparent px-4 py-3 text-left transition-all duration-300 hover:border-sky-400/50 hover:from-sky-500/20 hover:shadow-[0_0_24px_-6px_rgba(56,189,248,0.45)] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
      >
        {/* Identity pill */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 shadow-[0_0_16px_-4px_rgba(56,189,248,0.7)]">
            <img
              src="/2.2.png"
              alt="Teklrn"
              className="h-9 w-9 object-contain rounded-full p-[8%]"
            />
            {/* pulsing live dot */}
            <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="bg-gradient-to-r from-sky-300 to-blue-400 bg-clip-text text-transparent font-extrabold text-lg tracking-tight">
                teklrn
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-400/10 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                Social
              </span>
            </div>
            <p className="text-xs text-gray-400 truncate">Live feed · tech, AI, space, sports</p>
          </div>
        </div>

        {/* Live activity cue */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-gray-300">
            <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
            Live
          </span>
          <span
            className={`text-sky-400 text-sm transition-all duration-300 ${
              pulse ? "opacity-100 scale-110" : "opacity-60 group-hover:opacity-100"
            }`}
          >
            ↻
          </span>
        </div>

        {/* shimmer on pulse */}
        {pulse && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
          >
            <span className="absolute inset-0 -translate-x-full animate-[shimmer_0.7s_ease-out] bg-gradient-to-r from-transparent via-sky-400/30 to-transparent" />
          </span>
        )}
      </button>
    </header>
  );
}