"use client";

import { useState } from "react";

const TOPICS = ["AI", "Tech", "Science", "Space", "Finance", "Sports", "Gaming", "Music", "Climate", "World"];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PromotePostModal({ onClose }: { onClose?: () => void }) {
  const [sponsorshipId] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorUrl, setSponsorUrl] = useState("");
  const [cta, setCta] = useState("Learn more");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [targetTopics, setTargetTopics] = useState<string[]>(["Tech"]);
  const [budget, setBudget] = useState("20");
  const [dailyRate, setDailyRate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validId = UUID_RE.test(sponsorshipId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/social/sponsorships/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sponsorshipId,
          sponsorName,
          sponsorUrl,
          cta,
          body,
          imageUrl: imageUrl || null,
          targetTopics,
          budgetCents: Math.round(Number(budget) * 100),
          dailyRateCents: dailyRate ? Math.round(Number(dailyRate) * 100) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Checkout failed");
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4">
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0f1013] p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Promote a post</h2>
          {onClose && (
            <button onClick={onClose} className="text-gray-400 hover:text-white" aria-label="Close">
              ×
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-400">
          Pay a flat budget to inject a labeled Sponsored card into For You and Explore for non-Pro users.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm text-gray-300">Sponsor name</label>
              <input
                value={sponsorName}
                onChange={(e) => setSponsorName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none"
                placeholder="Acme"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-300">Sponsor URL</label>
              <input
                value={sponsorUrl}
                onChange={(e) => setSponsorUrl(e.target.value)}
                required
                type="url"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none"
                placeholder="https://example.com"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-300">Promo text</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              minLength={20}
              maxLength={2000}
              rows={4}
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none"
              placeholder="Say something useful about your product…"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm text-gray-300">CTA label</label>
              <input
                value={cta}
                onChange={(e) => setCta(e.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-300">Image URL (optional)</label>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                type="url"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none"
                placeholder="https://…"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-300">Target topics</label>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((topic) => (
                <label key={topic} className="flex items-center gap-1.5 text-sm text-gray-300">
                  <input
                    type="checkbox"
                    checked={targetTopics.includes(topic)}
                    onChange={(e) =>
                      setTargetTopics((prev) =>
                        e.target.checked ? [...prev, topic] : prev.filter((t) => t !== topic),
                      )
                    }
                  />
                  {topic}
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm text-gray-300">Budget (USD)</label>
              <input
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                required
                type="number"
                min="1"
                step="1"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white focus:border-brand-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-300">Daily rate (USD, optional)</label>
              <input
                value={dailyRate}
                onChange={(e) => setDailyRate(e.target.value)}
                type="number"
                min="0"
                step="0.5"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white focus:border-brand-blue focus:outline-none"
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex items-center gap-3">
            <button
              disabled={busy || !validId}
              className="rounded-full bg-brand-blue px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Redirecting to Stripe…" : "Continue to payment"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-white/15 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}