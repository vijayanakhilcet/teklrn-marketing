"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ConversationWithMeta } from "@/lib/message-store";
import MessagesSidebar from "@/components/social/MessagesSidebar";
import MessageThread from "@/components/social/MessageThread";
import CreateGroupModal from "@/components/social/CreateGroupModal";
import { setUnread, getUnread } from "@/lib/unread-state";

type ThreadMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: "text" | "image" | "voice" | "system";
  content: string | null;
  media_url: string | null;
  media_duration_sec: number | null;
  reply_to_message_id: string | null;
  deleted_at: string | null;
  created_at: string;
  sender: { id: string; name: string; username: string | null; from_color: string; to_color: string };
  reply_to: ThreadMessage | null;
};

const isBrowser = typeof window !== "undefined";
const isMobile = isBrowser && window.innerWidth < 768;

export default function MessagesApp({ initialUserId }: { initialUserId: string }) {
  const me = initialUserId;
  const [conversations, setConversations] = useState<ConversationWithMeta[]>([]);
  const [active, setActive] = useState<ConversationWithMeta | null>(null);
  const [activeMessages, setActiveMessages] = useState<ThreadMessage[]>([]);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [mobileThread, setMobileThread] = useState(false);
  const [size, setSize] = useState(isMobile);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const searchParams = useSearchParams();
  const channelRef = useRef<RealtimeChannel | null>(null);
  const presenceRef = useRef<RealtimeChannel | null>(null);
  const typingTimers = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  const loadThreadMessages = useCallback(async (id: string) => {
    try {
      const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${base}/api/social/messages/${id}/messages?limit=50`, { credentials: "include" });
      if (!res.ok) { setActiveMessages([]); return; }
      const json = await res.json();
      setActiveMessages((json.messages ?? []) as ThreadMessage[]);
    } catch {
      setActiveMessages([]);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${base}/api/social/messages`, { credentials: "include" });
      if (!res.ok) { setConversations([]); return; }
      const json = await res.json();
      const list = (json.conversations ?? []) as ConversationWithMeta[];
      setConversations(list);
      const total = list.reduce((s, c) => s + c.unreadCount, 0);
      setUnread(total);
      const dm = searchParams.get("dm");
      if (!active && dm) {
        const found = list.find((c) => c.id === dm);
        if (found) {
          setActive(found);
          loadThreadMessages(found.id);
        }
      } else if (!active && list.length > 0) {
        setActive(list[0]);
      }
    } catch {
      setConversations([]);
    }
  }, [active, searchParams, loadThreadMessages]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onResize = () => setSize(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const appendMessage = useCallback((msg: ThreadMessage) => {
    setActiveMessages((prev) => [...prev, msg]);
  }, []);

  // ---- Realtime: new messages ----
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel("realtime:messages");
    channel
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload: Record<string, unknown>) => {
          const row = (payload as { new?: { conversation_id: string; sender_id: string; created_at: string } }).new ?? null;
          if (!row) return;
          const convId = row.conversation_id;
          if (row.sender_id !== me && conversations.some((c) => c.id === convId)) {
            setUnread(getUnread() + 1);
          }
          load();
          if (active && active.id === convId) {
            const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
            fetch(`${base}/api/social/messages/${convId}/messages?limit=5`, { credentials: "include" })
              .then((r) => r.json())
              .then((json) => {
                const msgs = (json.messages ?? []) as ThreadMessage[];
                if (msgs.length) appendMessage(msgs[msgs.length - 1]);
              })
              .catch(() => {});
          }
        }
      )
      .on(
        "broadcast",
        { event: "typing" },
        (payload: Record<string, unknown>) => {
          const { conversationId, userId, name } = (payload.payload as { conversationId?: string; userId?: string; name?: string } | undefined) ?? {};
          if (!conversationId || !userId || !name || userId === me) return;
          if (active && active.id === conversationId) {
            setTypingUsers((prev) => [...new Set([...prev, name])]);
          }
          clearTimeout(typingTimers.current[conversationId]);
          typingTimers.current[conversationId] = setTimeout(() => {
            if (active && active.id === conversationId) {
              setTypingUsers((prev) => prev.filter((n) => n !== name));
            }
          }, 3000);
        }
      );
    channel.subscribe();
    channelRef.current = channel;
    return () => { channel.unsubscribe(); channelRef.current = null; };
  }, [supabase, me, conversations, active, load, appendMessage]);

  // ---- Presence ----
  useEffect(() => {
    if (!supabase) return;
    const p = supabase.channel("realtime:presence");
    p
      .on("presence", { event: "join" }, () => {
        setOnlineUsers(new Set(Object.keys(p.presenceState() as Record<string, unknown>)));
      })
      .on("presence", { event: "leave" }, () => {
        setOnlineUsers(new Set(Object.keys(p.presenceState() as Record<string, unknown>)));
      })
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") p.track({ online: true, user_id: me });
      });
    presenceRef.current = p;
    return () => { p.unsubscribe(); presenceRef.current = null; };
  }, [supabase, me]);

  const sendTyping = useCallback(() => {
    if (!channelRef.current || !active) return;
    const other = active.participants.find((p) => p.id !== me);
    channelRef.current.send({
      type: "broadcast",
      event: "typing",
      payload: { conversationId: active.id, userId: me, name: other?.name ?? "You" },
    });
  }, [channelRef, active, me]);

  const sendRecording = useCallback((rec: boolean) => {
    if (!channelRef.current || !active) return;
    channelRef.current.send({
      type: "broadcast",
      event: "recording",
      payload: { conversationId: active.id, userId: me, recording: rec },
    });
  }, [channelRef, active]);

  const handleSendText = useCallback((text: string, replyToId: string | null) => {
    if (!active) return;
    const optimistic: ThreadMessage = {
      id: "opt-" + Math.random(),
      conversation_id: active.id,
      sender_id: me,
      message_type: "text",
      content: text,
      media_url: null,
      media_duration_sec: null,
      reply_to_message_id: replyToId,
      deleted_at: null,
      created_at: new Date().toISOString(),
      sender: { id: me, name: "You", username: null, from_color: "#3b82f6", to_color: "#9b72f2" },
      reply_to: replyToId ? activeMessages.find((m) => m.id === replyToId) ?? null : null,
    };
    appendMessage(optimistic);
    sendTyping();
    const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
    fetch(`${base}/api/social/messages/${active.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ message_type: "text", content: text, reply_to_message_id: replyToId }),
    }).catch(() => {});
  }, [active, me, activeMessages, appendMessage, sendTyping]);

  const handleSendVoice = useCallback(async (blob: Blob, durationSec: number) => {
    if (!active) return;
    const optimisticUrl = URL.createObjectURL(blob);
    const optimistic: ThreadMessage = {
      id: "opt-" + Math.random(),
      conversation_id: active.id,
      sender_id: me,
      message_type: "voice",
      content: null,
      media_url: optimisticUrl,
      media_duration_sec: durationSec,
      reply_to_message_id: null,
      deleted_at: null,
      created_at: new Date().toISOString(),
      sender: { id: me, name: "You", username: null, from_color: "#3b82f6", to_color: "#9b72f2" },
      reply_to: null,
    };
    appendMessage(optimistic);
    sendRecording(false);
    try {
      const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const up = await fetch(`${base}/api/social/messages/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ filename: "voice.webm", contentType: "audio/webm" }),
      });
      if (!up.ok) throw new Error("upload url");
      const { url, path } = await up.json();
      const put = await fetch(url, { method: "PUT", body: blob, headers: { "Content-Type": "audio/webm" } });
      if (!put.ok) throw new Error("upload put");
      const mu = await fetch(`${base}/api/social/messages/media-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      if (!mu.ok) throw new Error("media url");
      const { media_url } = await mu.json();
      await fetch(`${base}/api/social/messages/${active.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message_type: "voice", content: null, media_url, media_duration_sec: durationSec }),
      });
      URL.revokeObjectURL(optimisticUrl);
    } catch (e) {
      console.error("voice send failed", e);
    }
  }, [active, me, appendMessage, sendRecording]);

  const handleSendImage = useCallback((file: File, media_url: string) => {
    if (!active) return;
    const optimistic: ThreadMessage = {
      id: "opt-" + Math.random(),
      conversation_id: active.id,
      sender_id: me,
      message_type: "image",
      content: null,
      media_url,
      media_duration_sec: null,
      reply_to_message_id: null,
      deleted_at: null,
      created_at: new Date().toISOString(),
      sender: { id: me, name: "You", username: null, from_color: "#3b82f6", to_color: "#9b72f2" },
      reply_to: null,
    };
    appendMessage(optimistic);
    const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
    fetch(`${base}/api/social/messages/${active.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ message_type: "image", content: null, media_url }),
    }).catch(() => {});
  }, [active, me, appendMessage]);

  return (
    <div className="flex flex-col h-full bg-black">
      <div className="flex-1 flex">
        {!size && (
          <MessagesSidebar
            me={me}
            conversations={conversations}
            onSelect={(c) => {
              setActive(c);
              loadThreadMessages(c.id);
            }}
            onNewGroup={() => setShowGroupModal(true)}
            refresh={load}
          />
        )}
        <div className="flex-1 min-w-0 flex flex-col">
          {size ? (
            mobileThread && active ? (
              <div className="flex flex-col h-full">
                <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between bg-black/50">
                  <button onClick={() => setMobileThread(false)} className="text-white hover:text-brand-blue transition-colors">← Messages</button>
                  <span className="text-white font-medium">{active.name ?? active.participants.find((p) => p.id !== me)?.name}</span>
                </div>
                <MessageThread
                  conversation={active}
                  messages={activeMessages}
                  me={me}
                  onlineUsers={onlineUsers}
                  typingUsers={typingUsers}
                  onSendText={handleSendText}
                  onSendVoice={handleSendVoice}
                  onSendImage={handleSendImage}
                  onTyping={sendTyping}
                />
              </div>
            ) : (
              <MessagesSidebar
                me={me}
                conversations={conversations}
                onSelect={(c) => { setActive(c); loadThreadMessages(c.id); setMobileThread(true); }}
                onNewGroup={() => setShowGroupModal(true)}
                refresh={load}
              />
            )
          ) : (
            active ? (
              <MessageThread
                conversation={active}
                messages={activeMessages}
                me={me}
                onlineUsers={onlineUsers}
                typingUsers={typingUsers}
                onSendText={handleSendText}
                onSendVoice={handleSendVoice}
                onSendImage={handleSendImage}
                onTyping={sendTyping}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 text-sm">Select a conversation to start messaging</div>
            )
          )}
        </div>
      </div>
      <CreateGroupModal
        open={showGroupModal}
        onClose={() => setShowGroupModal(false)}
        onCreated={(conversationId) => {
          setShowGroupModal(false);
          load();
          const created = conversations.find((c) => c.id === conversationId);
          if (created) setActive(created);
        }}
        me={me}
      />
    </div>
  );
}
