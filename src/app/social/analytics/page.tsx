"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Analytics = {
  posts: { count: number; likes: number; reposts: number; comments: number };
  conversions: { total: number; byType: Record<string, number> };
  tips: { count: number; revenue: number; platformRevenue: number };
  series: { date: string; clicks: number; crossSellClicks: number }[];
};

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/social/analytics", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) return res.json().then((d) => Promise.reject(new Error(d.error ?? "Failed")));
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-24">
        <div className="h-8 w-56 animate-pulse rounded bg-white/10" />
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-white">Creator analytics</h1>
        <p className="mt-2 text-gray-400">
          {error === "Pro subscription required"
            ? "Analytics are a Teklrn Social Pro perk."
            : error}
        </p>
        <Link
          href="/billing?plan=pro"
          className="mt-6 inline-block rounded-full bg-brand-blue px-5 py-2.5 font-medium text-white hover:bg-brand-blueDark"
        >
          Go to billing
        </Link>
      </main>
    );
  }

  if (!data) {
    return <main className="mx-auto max-w-xl px-6 py-24 text-center text-gray-400">No analytics data yet.</main>;
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-24">
      <h1 className="text-3xl font-bold text-white">Creator analytics</h1>
      <p className="mt-1 text-gray-400">Last 30 days for your posts, clicks, and tips.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Posts" value={String(data.posts.count)} />
        <Stat label="Likes" value={String(data.posts.likes)} />
        <Stat label="Comments" value={String(data.posts.comments)} />
        <Stat label="Conversions" value={String(data.conversions.total)} />
        <Stat
          label="Tip revenue"
          value={`$${(data.tips.revenue / 100).toFixed(2)}`}
        />
        <Stat label="Platform revenue" value={`$${(data.tips.platformRevenue / 100).toFixed(2)}`} />
      </div>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        <h2 className="font-semibold text-white">Conversions by type</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(data.conversions.byType).length === 0 && (
            <p className="text-sm text-gray-400">No events yet.</p>
          )}
          {Object.entries(data.conversions.byType).map(([type, count]) => (
            <span
              key={type}
              className="rounded-full bg-white/5 px-3 py-1 text-xs text-gray-300"
            >
              {type}: {count}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        <h2 className="font-semibold text-white">Last 14 days</h2>
        <div className="mt-4 flex h-32 items-end gap-2">
          {data.series.map((point) => {
            const max = Math.max(1, ...data.series.map((s) => s.clicks));
            const height = Math.max(4, (point.clicks / max) * 100);
            return (
              <div key={point.date} className="flex-1">
                <div
                  className="w-full rounded-t bg-brand-blue/70"
                  style={{ height: `${height}%` }}
                  title={`${point.date}: ${point.clicks} clicks`}
                />
              </div>
            );
          })}
        </div>
      </section>

      <Link href="/social" className="mt-6 inline-block text-sm text-brand-blue hover:underline">
        ← Back to Social
      </Link>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <p className="text-xs uppercase tracking-wider text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}