"use client";

import { useEffect } from "react";
import Ad from "@/components/social/Ad";

const EZOIC = process.env.NEXT_PUBLIC_EZOIC_PLACEHOLDER as string | undefined;
const CARBON_SERVE = process.env.NEXT_PUBLIC_CARBON_SERVE as string | undefined;
const CARBON_PLACEMENT = process.env.NEXT_PUBLIC_CARBON_PLACEMENT as string | undefined;
const EA_PUB = process.env.NEXT_PUBLIC_ETHICALADS_PUB as string | undefined;
const EA_KEY = process.env.NEXT_PUBLIC_ETHICALADS_KEY as string | undefined;

type EzWindow = Window & { ezstandalone?: { cmds: (() => void)[]; showPlaceholders?: () => void } };

function inject(id: string, src: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

// Provider-agnostic ad slot. Configure any of Ezoic, Carbon, or EthicalAds via
// env vars; falls back to the AdSense <Ad/> unit (or a placeholder) if unset.
export default function AdSlot({ format = "auto" }: { format?: string }) {
  const carbon = CARBON_SERVE && CARBON_PLACEMENT;
  const ethical = EA_PUB && EA_KEY;

  useEffect(() => {
    if (EZOIC) {
      inject("teklrn-ezoic", "//go.ezoic.net/ezoimtl.js");
      const w = window as EzWindow;
      w.ezstandalone = w.ezstandalone || { cmds: [] };
      w.ezstandalone.cmds.push(() => w.ezstandalone?.showPlaceholders?.());
    }
    if (carbon) inject("teklrn-carbon", `//cdn.carbonads.com/carbon.js?serve=${CARBON_SERVE}&placement=${CARBON_PLACEMENT}`);
    if (ethical) inject("teklrn-ethical", "https://media.ethicalads.io/media/client/ethicalads.min.js");
  }, [carbon, ethical]);

  if (EZOIC) {
    return <div id={EZOIC} className="mx-4 my-3 min-h-[90px]" />;
  }

  if (carbon) {
    return <div className="mx-4 my-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3" />;
  }

  if (ethical) {
    return (
      <div className="mx-4 my-3">
        <div data-ea-publisher={EA_PUB} data-ea-key={EA_KEY} data-ea-style="fixedbox" />
      </div>
    );
  }

  return <Ad format={format} />;
}