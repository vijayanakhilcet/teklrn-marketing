"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const supabase = supabaseBrowser();
    if (!supabase) {
      setReady(true);
      return;
    }

    let mounted = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const tokenHash = params.get("token_hash");
    const otpType = params.get("type");

    const sync = async () => {
      const { data } = await supabase.auth.getSession();
      if (mounted) setHasSession(Boolean(data.session));
    };

    const start = async () => {
      if (tokenHash && otpType === "recovery") {
        await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
      } else if (code) {
        await supabase.auth.exchangeCodeForSession(code);
      }
      await sync();
      if (mounted) setReady(true);
    };
    void start();

    const { data: sub } = supabase.auth.onAuthStateChange((_event: string, session: Session | null) => {
      if (mounted) setHasSession(Boolean(session));
    });

    const timer = setTimeout(() => {
      void sync();
    }, 1500);

    return () => {
      mounted = false;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const res = await fetch(`${window.location.origin}/api/social/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not request reset");
      setSent(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not request reset");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (password.length < 6) {
      setErr("Use at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setErr("Passwords do not match.");
      return;
    }
    const supabase = supabaseBrowser();
    if (!supabase) {
      setErr("Auth is not configured.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setErr(error.message);
      return;
    }
    window.location.href = "/social/messages";
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-black text-white">
        <span className="text-sm text-gray-400">Loading...</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-black px-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0b0b0d] p-6">
        <h1 className="mb-4 text-lg font-bold text-white">
          {hasSession ? "Set a new password" : "Reset password"}
        </h1>

        {hasSession ? (
          <form onSubmit={submit}>
            <label className="mb-1 block text-xs text-gray-400">New password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
              className="mb-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white focus:border-brand-blue focus:outline-none"
            />
            <label className="mb-1 block text-xs text-gray-400">Confirm password</label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={6}
              required
              className="mb-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white focus:border-brand-blue focus:outline-none"
            />
            {err && <p className="mb-3 text-xs text-red-400">{err}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-blueDark disabled:opacity-50"
            >
              {busy ? "Saving..." : "Update password"}
            </button>
          </form>
        ) : sent ? (
          <>
            <p className="mb-4 text-sm text-gray-300">
              If an account exists for that email, we sent a reset link. Open it on this device to set a new password.
            </p>
            <button
              type="button"
              onClick={() => { setSent(false); setEmail(""); }}
              className="w-full rounded-full border border-white/15 px-4 py-2.5 text-sm text-white hover:bg-white/5"
            >
              Send another
            </button>
          </>
        ) : (
          <form onSubmit={requestReset}>
            <label className="mb-1 block text-xs text-gray-400">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mb-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white focus:border-brand-blue focus:outline-none"
            />
            {err && <p className="mb-3 text-xs text-red-400">{err}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-blueDark disabled:opacity-50"
            >
              {busy ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-xs text-gray-500">
          <a href="/social" className="text-brand-blue hover:underline">Back to Teklrn Social</a>
        </p>
      </div>
    </div>
  );
}