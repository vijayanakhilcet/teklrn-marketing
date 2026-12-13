"use client";

import { useEffect } from "react";

// Registers the service worker (public/sw.js) so the installed PWA caches
// static assets for instant repeat launches. No-op where unsupported.
export default function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration failures (e.g. private mode) are non-fatal.
      });
    }
  }, []);
  return null;
}
