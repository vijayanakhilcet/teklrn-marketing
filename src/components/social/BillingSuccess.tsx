"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Entitlement = { isPro: boolean; plan: string | null; proUntil: string | null };

export function SuccessContent() {
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const res = await fetch("/api/social/entitlement", { cache: "no-store" });
        const data = (await res.json()) as Entitlement;
        if (!cancelled) setEntitlement(data);
      } catch {
        // ignore transient errors
      }
      if (!cancelled && attempts < 20) {
        setTimeout(() => setAttempts((a) => a + 1), 2000);
      }
    }
    check();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts]);

  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20">
        <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-white">
        {entitlement?.isPro ? "Subscription activated!" : "Payment received. Confirming…"}
      </h1>
      <p className="mt-2 text-gray-400">
        {entitlement?.isPro
          ? `You're on ${entitlement.plan === "team" ? "Team" : "Pro"} ${
              entitlement.proUntil
                ? `until ${new Date(entitlement.proUntil).toLocaleDateString()}`
                : ""
            }.`
          : "This can take a few seconds. If you're still waiting after a minute, contact support."}
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Link
          href="/social"
          className="rounded-full bg-brand-blue px-5 py-2.5 font-medium text-white hover:bg-brand-blueDark"
        >
          Go to Social
        </Link>
        <Link
          href="/usage"
          className="rounded-full border border-white/15 px-5 py-2.5 font-medium text-gray-200 hover:bg-white/5"
        >
          View usage
        </Link>
      </div>
    </div>
  );
}