"use client";

import { useEffect, useState } from "react";
import SponsoredPost from "@/components/social/SponsoredPost";
import { sponsors, type Sponsor } from "@/app/social/data";
import { usePro } from "@/components/social/use-pro";

type DbSponsor = {
  id: string;
  sponsor_name: string;
  sponsor_handle: string | null;
  sponsor_url: string;
  cta: string;
  body: string;
  image_url: string | null;
};

const PALETTE: [string, string][] = [
  ["#0ea5e9", "#6366f1"],
  ["#8b5cf6", "#ec4899"],
  ["#10b981", "#84cc16"],
  ["#f59e0b", "#ef4444"],
];

let cache: Promise<DbSponsor[] | null> | null = null;

function fetchSponsors(): Promise<DbSponsor[] | null> {
  if (!cache) {
    cache = fetch("/api/social/sponsorships", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => (data?.sponsorships ?? []))
      .catch(() => null);
  }
  return cache;
}

export default function SponsorSlot({ index }: { index: number }) {
  const pro = usePro();
  const [items, setItems] = useState<DbSponsor[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetchSponsors().then((data) => {
      if (alive) setItems(data);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (pro) return null;

  const dbItems = items ?? [];
  const staticItems: Sponsor[] = sponsors;

  const pool = dbItems.length
    ? dbItems.map((item) => ({
        name: item.sponsor_name,
        handle: item.sponsor_handle ?? "sponsor",
        from: PALETTE[index % PALETTE.length][0],
        to: PALETTE[index % PALETTE.length][1],
        text: item.body,
        cta: item.cta,
        url: item.sponsor_url,
        img:
          item.image_url ||
          `https://picsum.photos/seed/${encodeURIComponent(item.id)}/800/400`,
      }))
    : staticItems;

  const sponsor = pool[index % pool.length] as Sponsor;
  if (!sponsor) return null;

  return <SponsoredPost sponsor={sponsor} />;
}