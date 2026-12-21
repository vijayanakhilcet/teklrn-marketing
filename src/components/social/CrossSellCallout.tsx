"use client";

import { useEffect, useState } from "react";

const TARGET = "https://teklrn.com/pricing?utm_source=teklrn_social&utm_medium=cross_sell&utm_campaign=creator_tools";

export default function CrossSellCallout({ className = "" }: { className?: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  async function track() {
    try {
      await fetch("/api/social/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "cross_sell_click" }),
      });
    } catch {
      // analytics must never break the UI
    }
  }

  if (!mounted) return null;

  return (
    <aside
      className={`mx-4 my-4 rounded-2xl border border-brand-blue/30 bg-gradient-to-r from-brand-blue/10 via-white/[0.03] to-transparent p-4 ${className}`}
    >
      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">
        Powered by Teklrn AI
      </p>
      <p className="mt-1 text-sm text-gray-200">
        Turn this discussion into shipped code with the Teklrn CLI, VS Code extension,
        JetBrains plugin or Cloud Agent.
      </p>
      <a
        href={TARGET}
        target="_blank"
        rel="noopener noreferrer"
        onClick={track}
        className="mt-3 inline-flex items-center gap-1 rounded-full bg-brand-blue px-4 py-1.5 text-sm font-semibold text-white hover:bg-brand-blueDark transition-colors"
      >
        Explore Teklrn AI
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-7-7l7 7-7 7" />
        </svg>
      </a>
    </aside>
  );
}