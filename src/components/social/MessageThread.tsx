"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import MessageBubble from "@/components/social/MessageBubble";
import MessageComposer from "@/components/social/MessageComposer";
import type { ConversationWithMeta, MessageView } from "@/lib/message-store";

type MessageThreadProps = {
  conversation: ConversationWithMeta;
  messages: MessageView[];
  me: string;
  onlineUsers: Set<string>;
  typingUsers: string[];
  onSendText: (text: string, replyToId: string | null) => void;
  onSendVoice: (blob: Blob, durationSec: number) => void;
  onSendImage: (file: File, media_url: string) => void;
  onTyping: () => void;
};

const initials = (name: string) => (name.match(/\b\w/g) || []).join("").slice(0, 2).toUpperCase() || "?";

export default function MessageThread({
  conversation,
  messages,
  me,
  onlineUsers,
  typingUsers,
  onSendText,
  onSendVoice,
  onSendImage,
  onTyping,
}: MessageThreadProps) {
  const { id, type, name, avatar_url, participants, participantCount, myRole, isMuted } = conversation;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; content: string } | null>(null);
  const [menu, setMenu] = useState(false);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  useEffect(() => {
    const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
    fetch(`${base}/api/social/messages/${id}/read`, { method: "POST", credentials: "include" }).catch(() => {});
  }, [id, me]);

  const other = type === "direct" ? participants.find((p) => p.id !== me) : null;
  const isOnline = other ? onlineUsers.has(other.id) : false;

  const handleSendText = (text: string, replyToId: string | null) => {
    onTyping();
    onSendText(text, replyToId);
    setReplyTo(null);
  };

  const handleSendVoice = (blob: Blob, durationSec: number) => {
    onSendVoice(blob, durationSec);
  };

  const handleSendImage = (file: File, media_url: string) => {
    onSendImage(file, media_url);
  };

  const title = type === "group" ? (name ?? "Group") : other?.name ?? "Unknown";

  return (
    <div className="flex flex-col h-full border-l border-white/10 bg-black">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/50">
        <div className="flex items-center gap-3">
          <div className="relative w-10 h-10 shrink-0">
            <div
              className="w-10 h-10 rounded-full border border-white/10 overflow-hidden flex items-center justify-center text-white font-semibold text-xs"
              style={{ background: `linear-gradient(135deg, #4f46e5, #7c3aed)` }}
            >
              {avatar_url ? (
                <img src={avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                type === "group" ? (name?.slice(0, 2).toUpperCase() ?? "GP") : initials(other?.name ?? "U")
              )}
            </div>
            {type === "direct" && other && (
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-black bg-emerald-500" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-white font-medium text-sm truncate">{title}</div>
            <div className="flex items-center gap-1 text-[11px]">
              {type === "direct" ? (
                <>
                  <span className={`w-1.5 h-1.5 rounded-full bg-emerald-500 ${!isOnline ? "bg-gray-600" : ""}`} aria-hidden="true" />
                  <span className={isOnline ? "text-green-400" : "text-gray-500"}>{isOnline ? "Online" : "Last seen recently"}</span>
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span className="text-gray-400">{participantCount} members</span>
                </>
              )}
              {isMuted && <span className="text-gray-500">· muted</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-white/70">
          <button onClick={() => setMenu(!menu)} className="p-2 hover:bg-white/10 rounded-lg transition-colors" title="More" aria-label="More">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-1.707.707L16.414 7.5H4.586a1 1 0 01-.707-.293L1.707 7.293A1 1 0 013 4zM3 12a1 1 0 011-1h16a1 1 0 011 1v3.586a1 1 0 01-1.707.707L16.414 14.5H4.586a1 1 0 01-.707-.293L1.707 14.293A1 1 0 013 12zM9.75 17A1 1 0 0010.75 16H16a1 1 0 011 1v2.586a1 1 0 01-1.707.707L10.343 19.25a1 1 0 01-1.414-.083L7.586 18.5a1 1 0 01-.707-.293L5.414 18.293A1 1 0 014.75 17z" /></svg>
          </button>
        </div>
        {menu && (
          <div className="absolute right-4 mt-2 w-56 bg-[#0b0b0d] border border-white/10 rounded-xl p-2 shadow-2xl text-sm">
            <div className="px-2 py-1.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-2">Options</div>
            {type === "group" && myRole === "admin" && (
              <>
                <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white transition-colors">Add members</button>
                <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white transition-colors">Edit group name & avatar</button>
              </>
            )}
            {type === "group" && (
              <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white transition-colors">{isMuted ? "Unmute" : "Mute"} notifications</button>
            )}
            {type === "direct" && (
              <>
                <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white transition-colors">Mute notifications</button>
                <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white transition-colors">Block user</button>
              </>
            )}
            {type === "group" && (
              <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-red-400 transition-colors">Leave group</button>
            )}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-2 scroll-smooth">
        {messages.length === 0 && (
          <div className="text-center mt-10 text-gray-500 text-sm">No messages yet. Start the conversation.</div>
        )}
        {messages.map((msg) => {
          const isLast = msg === messages[messages.length - 1];
          return (
            <MessageBubble
              key={msg.id}
              message={{ ...msg, reply_to: msg.reply_to ?? null }}
              me={me}
              isGroup={type === "group"}
              last={isLast}
            />
          );
        })}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 ml-1 mb-1">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
            <span className="text-[11px] text-gray-400 italic">{typingUsers.map((u) => u).join(", ")} typing…</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <MessageComposer
        conversationId={id}
        me={me}
        onSendText={handleSendText}
        onSendVoice={handleSendVoice}
        onSendImage={handleSendImage}
        replyTo={replyTo}
        setReplyTo={setReplyTo}
      />
    </div>
  );
}
