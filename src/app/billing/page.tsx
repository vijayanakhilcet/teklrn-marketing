"use client";

import { useEffect, useState } from "react";

type Entitlement = { isPro: boolean; plan: string | null; proUntil: string | null };

export default function BillingPage() {
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/social/entitlement", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (alive) setEntitlement(data);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function startCheckout(plan: "pro" | "team") {
    setBusy(plan);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Checkout failed");
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setBusy(null);
    }
  }

  async function openPortal() {
    setBusy("portal");
    setError(null);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Portal failed");
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Portal failed");
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-24">
        <div className="h-8 w-48 animate-pulse rounded bg-white/10" />
        <div className="mt-8 h-40 animate-pulse rounded-2xl bg-white/5" />
      </main>
    );
  }

  const isPro = Boolean(entitlement?.isPro);
  const busyLabel = busy ? "Redirecting…" : null;

  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-3xl font-bold text-white">Billing</h1>
      <p className="mt-2 text-gray-400">
        Manage your Teklrn Social Pro subscription or upgrade to Team.
      </p>

      {error && (
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        <h2 className="font-semibold text-white">Current plan</h2>
        <p className="mt-1 text-sm text-gray-400">
          {isPro
            ? `Active: ${entitlement?.plan === "team" ? "Team" : entitlement?.plan === "pro_trial" ? "Pro trial" : "Pro"}${
                entitlement?.proUntil
                  ? ` until ${new Date(entitlement.proUntil).toLocaleDateString()}`
                  : ""
              }`
            : "Free plan"}
        </p>
        {isPro && (
          <button
            onClick={openPortal}
            disabled={busy === "portal"}
            className="mt-4 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5 disabled:opacity-50"
          >
            {busy === "portal" ? "Opening…" : "Manage subscription"}
          </button>
        )}
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-brand-blue/30 bg-brand-blue/5 p-6">
          <h2 className="text-lg font-semibold text-white">Teklrn Social Pro</h2>
          <p className="mt-1 text-sm text-gray-400">$10/month</p>
          <ul className="mt-3 space-y-1.5 text-sm text-gray-300">
            <li>Ad-free feed</li>
            <li>Verified badge</li>
            <li>Creator analytics</li>
            <li>Longer media limits + custom themes</li>
          </ul>
          <button
            onClick={() => (isPro ? openPortal() : startCheckout("pro"))}
            disabled={Boolean(busy)}
            className="mt-4 w-full rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blueDark disabled:opacity-50"
          >
            {isPro ? "Manage subscription" : busyLabel ?? "Subscribe — $10/mo"}
          </button>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
          <h2 className="text-lg font-semibold text-white">Teklrn AI Team</h2>
          <p className="mt-1 text-sm text-gray-400">$19/user/month</p>
          <ul className="mt-3 space-y-1.5 text-sm text-gray-300">
            <li>Everything in Pro</li>
            <li>Shared team workspace</li>
            <li>Higher token limits</li>
          </ul>
          <button
            onClick={() => (isPro ? openPortal() : startCheckout("team"))}
            disabled={Boolean(busy)}
            className="mt-4 w-full rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5 disabled:opacity-50"
          >
            {isPro ? "Manage subscription" : busyLabel ?? "Choose Team"}
          </button>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        <h2 className="font-semibold text-white">Teklrn AI tokens</h2>
        <p className="mt-1 text-sm text-gray-400">
          Purchase additional tokens pay-as-you-go on the{" "}
          <a href="/usage" className="text-brand-blue hover:underline">
            usage dashboard
          </a>
          .
        </p>
      </section>

      <p className="mt-6 text-center text-xs text-gray-500">
        Secure checkout powered by Stripe. Cancel anytime from the customer portal.
      </p>
    </main>
  );
}