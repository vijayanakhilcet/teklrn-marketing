"use client";

import { useState, useEffect } from "react";
import CreateGroupModal from "@/components/social/CreateGroupModal";
import type { ConversationWithMeta } from "@/lib/message-store";

type MessagesSidebarProps = {
  me: string;
  conversations: ConversationWithMeta[];
  onSelect: (c: ConversationWithMeta) => void;
  onNewGroup: () => void;
  refresh: () => void;
};

const initials = (name: string) => (name.match(/\b\w/g) || []).join("").slice(0, 2).toUpperCase() || "?";

export default function MessagesSidebar({
  me,
  conversations,
  onSelect,
  onNewGroup,
  refresh,
}: MessagesSidebarProps) {
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ id: string; name: string; username: string | null; from_color: string; to_color: string }>>([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);

  useEffect(() => {
    if (!query.trim() || !openSearch) { setSearchResults([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${typeof window === "undefined" ? "http://localhost:3000" : window.location.origin}/api/social/messages/search?q=${encodeURIComponent(query)}`);
        if (!res.ok) return;
        const json = await res.json();
        const users = (json.users ?? []) as Array<{ id: string; name: string; username: string | null; from_color: string; to_color: string }>;
        setSearchResults(users.filter((u) => u.id !== me));
      } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [query, openSearch, me]);

  const startDirect = (user: { id: string; name: string; username: string | null }) => {
    setOpenSearch(false);
    setQuery("");
    setSearchResults([]);
    const conv = conversations.find(
      (c) => c.type === "direct" && c.participants.some((p) => p.id === user.id)
    );
    if (conv) { onSelect(conv); return; }
    // Create a direct conversation via API
    fetch(`${typeof window === "undefined" ? "http://localhost:3000" : window.location.origin}/api/social/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ type: "direct", other_user_id: user.id }),
    })
      .then((r) => r.json())
      .then((json) => {
        const { conversationId } = json as { conversationId?: string };
        if (conversationId) {
          refresh();
          const created = conversations.find((c) => c.id === conversationId);
          if (created) onSelect(created);
        }
      });
  };

  const list = openSearch ? (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between">
        <button onClick={() => setOpenSearch(false)} className="text-gray-400 hover:text-white transition-colors" aria-label="Back">←</button>
        <span className="text-white font-medium">New message</span>
      </div>
      <div className="px-4 py-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people"
          className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-2 focus:border-brand-blue focus:outline-none"
        />
      </div>
      <div className="flex-1 overflow-y-auto">
        {searchResults.length === 0 && query.trim() && (
          <div className="px-4 py-4 text-center text-gray-500 text-sm">No users found</div>
        )}
        {searchResults.map((u) => (
          <button
            key={u.id}
            onClick={() => startDirect(u)}
            className="flex items-center gap-3 w-full px-4 py-3 hover:bg-white/5 transition-colors"
          >
            <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: `linear-gradient(135deg, ${u.from_color}, ${u.to_color})` }}>
              {initials(u.name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white text-sm truncate">{u.name}</div>
              <div className="text-[11px] text-gray-500 truncate">@{u.username}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  ) : (
      <div className="flex flex-col h-full min-w-[280px] max-w-[420px]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-black/40">
        <span className="text-white font-semibold text-lg">Messages</span>
        <div className="flex items-center gap-1">
          <button onClick={() => setOpenSearch(true)} className="w-8 h-8 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center" title="New chat" aria-label="New chat">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          </button>
          <button onClick={onNewGroup} className="w-8 h-8 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center" title="New group" aria-label="New group">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /></svg>
          </button>
        </div>
      </div>
      <div className="px-4 py-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search conversations"
          className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-2 focus:border-brand-blue focus:outline-none"
        />
      </div>
      <div className="flex-1 overflow-y-auto custom-scroll">
        {conversations.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <div className="text-gray-500 text-sm mb-4">No conversations yet</div>
            <button
              onClick={() => setOpenSearch(true)}
              className="w-full py-3 rounded-lg border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
              Start new conversation
            </button>
          </div>
        ) : (
          conversations
            .filter((c) => {
              const q = query.toLowerCase();
              return (
                (c.name ?? "").toLowerCase().includes(q) ||
                c.participants.some((p) => p.name.toLowerCase().includes(q) || (p.username ?? "").toLowerCase().includes(q))
              );
            })
            .map((c) => {
              const other = c.type === "direct" ? c.participants.find((p) => p.id !== me) : null;
              const title = c.type === "group" ? (c.name ?? "Group") : other?.name ?? "Unknown";
              const last = c.lastMessage;
              const preview = last
                ? last.media_url
                  ? last.message_type === "voice" ? `🎤 ${last.sender.name}: Voice message (${Math.floor(last.media_duration_sec || 0)}s)` : `📎 ${last.sender.name}: ${last.message_type}`
                  : `${last.sender.name}: ${last.content ?? ""}`
                : "Start conversation";
              const time = last ? new Date(last.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
              return (
                <button
                  key={c.id}
                  onClick={() => onSelect(c)}
                  className={`flex items-center gap-3 w-full px-4 py-3.5 hover:bg-white/5 transition-colors border-b border-white/5 ${c.isMuted ? "opacity-70" : ""}`}
                >
                  <div className="w-10 h-10 rounded-full shrink-0 border border-white/10 overflow-hidden flex items-center justify-center" style={{ background: `linear-gradient(135deg, #4f46e5, #7c3aed)` }}>
                    {c.avatar_url ? (
                      <img src={c.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-white font-semibold text-xs">{c.type === "group" ? (c.name?.slice(0, 2).toUpperCase() ?? "GP") : initials(other?.name ?? "U")}</div>
                    )}
                  </div>
                  {c.type === "direct" && other && (
                    <div className="w-2 h-2 rounded-full bg-emerald-500 absolute -mt-1 -ml-1 border-2 border-black" aria-hidden="true" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2 mb-0.5">
                      <span className="text-white text-sm font-medium truncate">{title}</span>
                      {c.unreadCount > 0 && (
                        <span className="flex-shrink-0 bg-brand-blue text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">{c.unreadCount}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-gray-400 truncate">{preview}</span>
                    </div>
                  </div>
                  <span className="text-[11px] text-gray-600 shrink-0 whitespace-nowrap">{time}</span>
                  {c.isMuted && (
                    <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728m5.657-5.657a9 9 0 000 12.728" /></svg>
                  )}
                </button>
              );
            })
        )}
      </div>
      <div className="px-4 py-3 border-t border-white/10">
        <button onClick={onNewGroup} className="w-full py-2 rounded-lg border border-white/20 text-white text-sm hover:bg-white/5 transition-colors flex items-center justify-center gap-2">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          New Group
        </button>
      </div>
    </div>
  );

  return (
    <>
      {list}
      <CreateGroupModal open={showGroupModal} onClose={() => setShowGroupModal(false)} onCreated={onNewGroup} me={me} />
    </>
  );
}
