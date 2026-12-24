"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useState, useEffect, useRef, useCallback } from "react";

type MessageBubbleProps = {
  message: {
    id: string;
    sender_id: string;
    message_type: "text" | "image" | "voice" | "system";
    content: string | null;
    media_url: string | null;
    media_duration_sec: number | null;
    reply_to_message_id: string | null;
    created_at: string;
    sender: { id: string; name: string; username: string | null; from_color: string; to_color: string };
    reply_to: {
      id: string;
      sender_id: string;
      message_type: string;
      content: string | null;
      media_url: string | null;
      sender: { id: string; name: string };
      created_at: string;
    } | null;
  };
  me: string;
  isGroup: boolean;
  last: boolean;
};

export default function MessageBubble({
  message,
  me,
  isGroup,
  last,
}: MessageBubbleProps) {
  const outgoing = message.sender_id === me;
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [showMedia, setShowMedia] = useState(false);

  const timeAgo = useCallback(() => {
    const d = new Date(message.created_at);
    const now = new Date();
    const sec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (sec < 60) return "just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const h = Math.floor(min / 60);
    return `${h}h ago`;
  }, [message.created_at]);

  const isVoice = message.message_type === "voice" && message.media_url;
  const isImage = message.message_type === "image" && message.media_url;
  const isSystem = message.message_type === "system";

  useEffect(() => {
    if (isVoice && message.media_url && !audioRef.current) {
      const a = new Audio(message.media_url);
      a.onloadedmetadata = () => setDuration(a.duration);
      a.onended = () => { setPlaying(false); setTime(0); };
      a.ontimeupdate = () => setTime(a.currentTime);
      audioRef.current = a;
    }
    return () => {
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    };
  }, [isVoice, message.media_url]);

  const toggleVoice = () => {
    if (!audioRef.current) return;
    if (playing) audioRef.current.pause();
    else audioRef.current.play().catch(() => {});
    setPlaying(!playing);
  };

  const [speed, setSpeed] = useState(1);

  return (
    <div
      className={`flex w-full mb-2 ${
        outgoing ? "justify-end" : "justify-start"
      }`}
    >
      {!outgoing && isGroup && !isSystem && (
        <div className="text-[10px] text-gray-400 mb-0.5 ml-1 font-medium">
          {message.sender.name}
        </div>
      )}
      <div
        className={`max-w-[80%] rounded-2xl p-3 text-sm leading-relaxed ${
          outgoing
            ? "bg-brand-blue text-white"
            : "bg-white/10 text-white border border-white/10"
        } ${outgoing ? "rounded-tr-none" : "rounded-tl-none"} ${
          isSystem ? "bg-transparent border-none text-center text-gray-500 text-[11px] italic w-full max-w-[60%] m-auto" : ""
        }`}
      >
        {message.reply_to && (
          <div className="mb-2 ml-1 border-l-2 border-white/20 pl-2 text-xs text-gray-300 italic">
            <span className="font-bold text-white">{message.reply_to.sender.name}:</span>{" "}
            {message.reply_to.media_url
              ? `📎 ${message.reply_to.message_type}`
              : message.reply_to.content?.slice(0, 60) || ""}
          </div>
        )}
        {isSystem ? (
          message.content
        ) : isVoice ? (
          <div className="flex items-center gap-2">
            <button
              onClick={toggleVoice}
              aria-label={playing ? "Pause voice" : "Play voice"}
              className="flex-shrink-0 p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            >
              {playing ? (
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12V4m0 0H4l4 4m0 0l-4 4m4 4V12" /></svg>
              ) : (
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.12-2.128a1 1 0 00-1.48.868v5.52c0 .61.37 1.13.91 1.41l3.12 2.128a1 1 0 001.48-.868V12.03c0-.61-.37-1.13-.91-1.41z" /></svg>
              )}
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1 text-[10px] text-gray-300 mb-0.5">
                <span>{Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")}</span>
                <span>/</span>
                <span>{Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}</span>
              </div>
              <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-blue transition-all duration-100"
                  style={{ width: duration ? (time / duration) * 100 : 0 }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                <button
                  onClick={() => setSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1)}
                  className="hover:text-white transition-colors"
                  aria-label="Playback speed"
                >
                  {speed}×
                </button>
              </div>
            </div>
          </div>
        ) : isImage ? (
          <button
            onClick={() => setShowMedia(!showMedia)}
            className="block"
          >
            <img
              src={message.media_url ?? ""}
              alt="Attachment"
              className="rounded-lg max-h-64 object-cover cursor-pointer hover:opacity-90 transition-opacity"
              style={{ maxWidth: 300 }}
            />
          </button>
        ) : (
          <div className="prose-sm invert">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content ?? ""}</ReactMarkdown>
          </div>
        )}
        {last && outgoing && (
          <div className="mt-1 flex items-center justify-end gap-1">
            <span className="text-[10px] text-brand-blue font-medium">✓✓</span>
            <span className="text-[10px] text-gray-500">{timeAgo()}</span>
          </div>
        )}
        {!last && outgoing && (
          <div className="mt-1 flex items-center justify-end gap-1">
            <span className="text-[10px] text-brand-blue font-medium">✓✓</span>
            <span className="text-[10px] text-gray-500 ml-1">{timeAgo()}</span>
          </div>
        )}
        {last && !outgoing && (
          <div className="mt-1 text-right">
            <span className="text-[10px] text-gray-600">{timeAgo()}</span>
          </div>
        )}
      </div>
      {!outgoing && !isGroup && !isSystem && (
        <div className="ml-1 flex items-center gap-1">
          <div
            className="w-2 h-2 rounded-full"
            style={{
              background: `linear-gradient(135deg, ${message.sender.from_color}, ${message.sender.to_color})`,
            }}
            aria-hidden="true"
          />
          <span className="text-[10px] text-gray-400">{timeAgo()}</span>
        </div>
      )}
    </div>
  );
}
