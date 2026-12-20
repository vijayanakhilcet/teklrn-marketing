"use client";

import { useEffect, useState } from "react";
import { subscribeUnread, getUnread } from "@/lib/unread-state";

export default function MessagesUnreadBadge() {
  const [count, setCount] = useState(getUnread());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch("/api/social/auth", { credentials: "include" });
        const json = await res.json();
        if (json.user && mounted) {
          const cr = await fetch("/api/social/messages", { credentials: "include" });
          const cj = await cr.json();
          const total = (cj.conversations ?? []).reduce((s: number, c: { unreadCount?: number }) => s + (c.unreadCount || 0), 0);
          setCount(total);
          setReady(true);
        } else {
          setReady(false);
        }
      } catch {
        setReady(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const unsub = subscribeUnread((c) => setCount(c));
    return unsub;
  }, []);

  if (!ready) return null;
  if (count <= 0) {
    return <span className="sr-only">Messages</span>;
  }

  return (
    <span className="flex-shrink-0 bg-brand-blue text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 ml-1">{count}</span>
  );
}
