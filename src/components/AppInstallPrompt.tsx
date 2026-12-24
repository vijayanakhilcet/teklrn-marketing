"use client";
import { useEffect, useState } from "react";

const DISMISS_KEY = "teklrn:install-dismissed";
const DISMISS_DAYS = 7;

function isStandalone() {
  if (typeof window === "undefined") return false;
  if ((navigator as unknown as { standalone?: boolean }).standalone === true) return true;
  return window.matchMedia?.("(display-mode: standalone)").matches ?? false;
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as unknown as { MSStream?: boolean }).MSStream;
}

export default function AppInstallPrompt() {
  const [show, setShow] = useState(false);
  const [deferred, setDeferred] = useState<Event | null>(null);
  const [iosSheet, setIosSheet] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    let dismissed = 0;
    try { dismissed = Number(localStorage.getItem(DISMISS_KEY) || 0); } catch {}
    if (dismissed && Date.now() - dismissed < DISMISS_DAYS * 86400000) return;

    const onBIP = (e: Event) => { e.preventDefault(); setDeferred(e); };
    window.addEventListener("beforeinstallprompt", onBIP);

    const t = setTimeout(() => setShow(true), 2500);
    const onScroll = () => { setShow(true); window.removeEventListener("scroll", onScroll); };
    window.addEventListener("scroll", onScroll, { passive: true, once: true });

    return () => {
      window.removeEventListener("beforeinstallprompt", onBIP);
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const dismiss = () => {
    setShow(false); setIosSheet(false);
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
  };

  const install = async () => {
    const promptEvent = deferred as { prompt?: () => void; userChoice?: Promise<unknown> } | null;
    if (promptEvent?.prompt) {
      promptEvent.prompt();
      try { await promptEvent.userChoice; } catch {}
      setDeferred(null);
      dismiss();
    } else if (isIOS()) {
      setIosSheet(true);
    }
  };

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-label="Install Teklrn app"
      style={{
        position: "fixed",
        bottom: "calc(64px + env(safe-area-inset-bottom, 0px))",
        left: 12,
        right: 12,
        zIndex: 1000,
        maxHeight: 56,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 12px",
        borderRadius: 12,
        background: "rgba(11,11,13,0.95)",
        border: "1px solid rgba(59,130,246,0.4)",
        boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
        backdropFilter: "blur(8px)",
      }}
    >
      <span style={{ fontSize: 13, fontWeight: 600, flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        Get the Teklrn App
      </span>
      <button
        onClick={install}
        style={{ height: 32, padding: "0 12px", fontSize: 12, fontWeight: 700, borderRadius: 8, background: "#3b82f6", color: "#fff", border: "none", cursor: "pointer" }}
      >
        Install
      </button>
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        style={{ width: 28, height: 28, fontSize: 16, borderRadius: 8, background: "transparent", color: "#9ca3af", border: "none", cursor: "pointer" }}
      >
        ✕
      </button>
      {iosSheet && (
        <div
          onClick={() => setIosSheet(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 1100 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "#111827", borderRadius: "16px 16px 0 0", padding: 20, width: "100%", maxWidth: 480, color: "#fff" }}
          >
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Install Teklrn</div>
            <div style={{ fontSize: 13, lineHeight: 1.6, color: "#cbd5e1" }}>
              1. Tap the Share button <span style={{ fontWeight: 700 }}>↑</span><br />
              2. Scroll and tap <strong>Add to Home Screen</strong><br />
              3. Tap <strong>Add</strong> to confirm
            </div>
            <button
              onClick={() => setIosSheet(false)}
              style={{ marginTop: 16, width: "100%", height: 36, borderRadius: 8, background: "#3b82f6", color: "#fff", border: "none", fontWeight: 700, cursor: "pointer" }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
