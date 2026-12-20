"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

type MessageButtonProps = {
  userId: string;
  me: string;
  label?: string;
};

export default function MessageButton({ userId, me, label = "Message" }: MessageButtonProps) {
  const router = useRouter();

  const onClick = useCallback(async () => {
    if (userId === me) {
      router.push("/social/messages");
      return;
    }
    try {
      const res = await fetch(`${typeof window === "undefined" ? "http://localhost:3000" : window.location.origin}/api/social/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ type: "direct", other_user_id: userId }),
      });
      const json = await res.json();
      if (json.conversationId) {
        router.push(`/social/messages?dm=${json.conversationId}`);
      } else {
        router.push("/social/messages");
      }
    } catch {
      router.push("/social/messages");
    }
  }, [router, userId, me]);

  return (
    <button onClick={onClick} className="w-full rounded-lg border border-brand-blue/50 bg-brand-blue/10 text-brand-blue text-sm font-medium py-2 hover:bg-brand-blue/20 transition-colors">
      {label}
    </button>
  );
}
