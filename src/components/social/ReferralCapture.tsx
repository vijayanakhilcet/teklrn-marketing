"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SITE_URL } from "@/lib/social-public";
import {
  captureReferral,
  claimReferral,
  clearReferralCode,
  hasClaimed,
  isValidRef,
  markClaimed,
  readReferralCode,
} from "@/lib/referrals";

export default function ReferralCapture({ initialRef }: { initialRef?: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [claimed, setClaimed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    if (isValidRef(initialRef)) captureReferral(initialRef);
    const stored = readReferralCode();
    if (isValidRef(stored)) setCode(stored);

    fetch("/api/social/auth")
      .then((r) => r.json())
      .then((d) => {
        if (active) setUserId(d?.user?.id ?? null);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [initialRef]);

  useEffect(() => {
    if (!userId || !code || claimed || dismissed || hasClaimed()) return;
    let active = true;
    claimReferral(code).then((ok) => {
      if (!active) return;
      markClaimed();
      setClaimed(ok);
    });
    return () => {
      active = false;
    };
  }, [userId, code, claimed, dismissed]);

  const inviteLink = userId ? `${SITE_URL}/social?ref=${userId}` : null;

  async function copy() {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this invite link:", inviteLink);
    }
  }

  async function share() {
    if (!inviteLink) return;
    if (navigator.share) {
      try {
        await navigator.share({ text: "Join me on Teklrn Social — get a 7-day Pro trial + 100 XP", url: inviteLink });
        return;
      } catch {
        // fall through to copy
      }
    }
    await copy();
  }

  if (dismissed) return null;

  return (
    <div className="mx-auto max-w-5xl px-4">
      <div className="mt-4 rounded-2xl border border-brand-blue/25 bg-gradient-to-r from-brand-blue/10 via-white/[0.02] to-transparent p-3 sm:flex sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">
            {claimed ? "Referral bonus applied 🎉" : "Invite friends — earn rewards"}
          </p>
          <p className="text-xs text-gray-400">
            Both sides get a 7-day Teklrn Social Pro trial + 100 XP after sign-in.
          </p>
        </div>

        <div className="mt-3 sm:mt-0 flex flex-col sm:flex-row items-center gap-2 sm:gap-3 w-full sm:w-auto">
          {inviteLink ? (
            <>
              <input
                readOnly
                value={inviteLink}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full sm:min-w-[220px] rounded-full border border-white/15 bg-black/30 px-4 py-1.5 text-xs text-gray-300 focus:outline-none focus:ring-1 focus:ring-brand-blue"
              />
              <button
                onClick={copy}
                className="w-full sm:w-auto rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-gray-200 hover:bg-white/5"
              >
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={share}
                className="w-full sm:w-auto rounded-full bg-brand-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-blueDark"
              >
                Share
              </button>
            </>
          ) : (
            <Link
              href="/"
              className="w-full sm:w-auto rounded-full bg-brand-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-blueDark text-center sm:text-left"
            >
              Sign in to invite
            </Link>
          )}

          {code && !claimed && (
            <span className="text-xs text-amber-300">Invite bonus pending</span>
          )}
        </div>

        <button
          onClick={() => {
            setDismissed(true);
            clearReferralCode();
          }}
          className="text-gray-500 hover:text-gray-300"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
    </div>
  );
}