"use client";

import { useState } from "react";

export default function AuthModal({
  onClose,
  initialMode = "in",
}: {
  onClose: () => void;
  initialMode?: "in" | "up" | "reset";
}) {
  const [mode, setMode] = useState<"in" | "up" | "reset">(initialMode);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${baseUrl}/api/social/auth/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password: pw, name, mode }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Authentication failed");
      window.dispatchEvent(new Event("teklrn:auth-changed"));
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${baseUrl}/api/social/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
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

  async function oauth(provider: "github" | "google") {
    try {
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${baseUrl}/api/social/auth/oauth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ provider }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "OAuth failed");
      if (json.url) window.location.href = json.url;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "OAuth failed.");
    }
  }

  if (mode === "reset") {
    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0b0b0d] p-6">
          <h2 className="mb-4 text-lg font-bold text-white">Reset password</h2>

          {sent ? (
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
                className="mb-3 w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white border border-white/15 focus:border-brand-blue focus:outline-none"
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

          <button
            type="button"
            onClick={() => { setMode("in"); setSent(false); setErr(""); }}
            className="mt-3 w-full text-xs text-gray-500 hover:text-white"
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-[#0b0b0d] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <img src="/2.2.png" alt="Teklrn" className="w-8 h-8 object-contain rounded-full p-[12%]" />
          <h2 className="text-white text-lg font-bold">
            {mode === "in" ? "Sign in to Teklrn Social" : "Create your account"}
          </h2>
        </div>

        {mode === "up" && (
          <>
            <label className="block text-gray-400 text-xs mb-1">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-3 focus:border-brand-blue focus:outline-none"
            />
          </>
        )}

        <label className="block text-gray-400 text-xs mb-1">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-3 focus:border-brand-blue focus:outline-none"
        />

        <label className="block text-gray-400 text-xs mb-1">Password</label>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="••••••••"
          className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-4 focus:border-brand-blue focus:outline-none"
        />

        {mode === "in" && (
          <div className="mb-3 text-right">
            <button
              type="button"
              onClick={() => { setMode("reset"); setSent(false); setErr(""); }}
              className="text-xs text-gray-400 hover:text-white"
            >
              Forgot password?
            </button>
          </div>
        )}

        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-brand-blue text-white font-semibold py-2.5 hover:bg-brand-blueDark transition-colors disabled:opacity-50"
        >
          {busy ? "Please wait..." : mode === "in" ? "Sign in" : "Sign up"}
        </button>

        <div className="flex gap-2 mt-3">
          <button type="button" onClick={() => oauth("github")} className="flex-1 rounded-lg border border-white/15 text-white text-sm py-2 hover:bg-white/5 transition-colors">GitHub</button>
          <button type="button" onClick={() => oauth("google")} className="flex-1 rounded-lg border border-white/15 text-white text-sm py-2 hover:bg-white/5 transition-colors">Google</button>
        </div>

        <p className="text-gray-500 text-xs mt-4 text-center">
          {mode === "in" ? (
            <>New here? <button type="button" onClick={() => setMode("up")} className="text-brand-blue hover:underline">Create an account</button></>
          ) : (
            <>Have an account? <button type="button" onClick={() => setMode("in")} className="text-brand-blue hover:underline">Sign in</button></>
          )}
        </p>
        <button type="button" onClick={onClose} className="w-full text-gray-500 text-xs mt-3 hover:text-white transition-colors">Cancel</button>
      </form>
    </div>
  );
}