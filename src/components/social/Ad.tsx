"use client";

import { useEffect } from "react";

const CLIENT = process.env.NEXT_PUBLIC_GOOGLE_ADS_CLIENT as string | undefined;
const SLOT = process.env.NEXT_PUBLIC_GOOGLE_ADS_SLOT as string | undefined;

type AdWindow = Window & { adsbygoogle?: unknown[] };

function loadScript() {
  if (document.getElementById("teklrn-adsbygoogle")) return;
  const s = document.createElement("script");
  s.id = "teklrn-adsbygoogle";
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
  document.head.appendChild(s);
}

// Google AdSense ad unit. Set NEXT_PUBLIC_GOOGLE_ADS_CLIENT and
// NEXT_PUBLIC_GOOGLE_ADS_SLOT to start serving real, revenue-generating ads.
export default function Ad({ format = "auto" }: { format?: string }) {
  useEffect(() => {
    if (!CLIENT || !SLOT) return;
    loadScript();
    const w = window as AdWindow;
    w.adsbygoogle = w.adsbygoogle || [];
    try {
      w.adsbygoogle.push({});
    } catch {
      // AdSense not ready yet; it will retry on the next unit.
    }
  }, []);

  if (!CLIENT || !SLOT) {
    return (
      <div className="mx-4 my-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] flex flex-col items-center justify-center py-8 text-center">
        <span className="text-gray-500 text-xs">Advertisement</span>
        <span className="text-gray-600 text-[11px] mt-1 px-4">
          Google AdSense — set NEXT_PUBLIC_GOOGLE_ADS_CLIENT &amp; NEXT_PUBLIC_GOOGLE_ADS_SLOT
        </span>
      </div>
    );
  }

  return (
    <div className="mx-4 my-3">
      <ins
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={CLIENT}
        data-ad-slot={SLOT}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}