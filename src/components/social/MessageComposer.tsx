"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import VoiceRecorder from "@/components/social/VoiceRecorder";

const EMOJIS = ["😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😌","😍","🥰","😘","😗","😙","😚","😋","😛","😜","😝","🤪","🤨","🧐","🤓","😎","🥸","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","😮","😳","😬","😰","😱","🥵","🥶","😭","😤","😠","😡","🤬","😷","🤒","🤕","🤢","🤮","🤧","😴","🤤","😪","😵","🤯","😖","😣","😞","😢","😭","😤","😠","😡","🤬","😈","👿","👹","👺","🤡","💩","👻","💀","☠️","👽","👾","🤖","🎃","😺","😸","😹","😻","😼","😽","🙀","😿","😾"];

type MessageComposerProps = {
  conversationId: string;
  me: string;
  onSendText: (text: string, replyTo: string | null) => void;
  onSendVoice: (blob: Blob, durationSec: number) => void;
  onSendImage: (file: File, media_url: string) => void;
  replyTo: { id: string; content: string } | null;
  setReplyTo: (r: { id: string; content: string } | null) => void;
};

export default function MessageComposer({
  onSendText,
  onSendVoice,
  onSendImage,
  replyTo,
  setReplyTo,
}: MessageComposerProps) {
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight}px`;
  }, []);

  const insertAtCursor = useCallback((value: string) => {
    const ta = textareaRef.current;
    if (!ta) { setText(text + value); return; }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    setText(text.slice(0, start) + value + text.slice(end));
    ta.focus();
    ta.setSelectionRange(start + value.length, start + value.length);
    adjustHeight();
  }, [text, adjustHeight]);

  useEffect(() => { adjustHeight(); }, [adjustHeight]);

  const handleEmoji = (emoji: string) => {
    insertAtCursor(emoji);
    setShowEmoji(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendText();
    }
  };

  const sendText = () => {
    const t = text.trim();
    if (!t) return;
    onSendText(t, replyTo?.id ?? null);
    setText("");
    setReplyTo(null);
    const ta = textareaRef.current;
    if (ta) ta.style.height = "auto";
  };

  const handleFiles = async (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const allowed = ["image/jpeg","image/png","image/gif","image/webp"];
    if (!allowed.includes(file.type)) {
      alert("Only images are supported.");
      return;
    }
    try {
      const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${base}/api/social/messages/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ filename: file.name, contentType: file.type }),
      });
      if (!res.ok) throw new Error("Upload url failed");
      const { url, path } = await res.json();
      const putRes = await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!putRes.ok) throw new Error("Upload failed");
      const mediaRes = await fetch(`${base}/api/social/messages/media-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      if (!mediaRes.ok) throw new Error("Media url failed");
      const { media_url } = await mediaRes.json();
      onSendImage(file, media_url);
    } catch (e) {
      console.error(e);
      alert("Failed to upload image.");
    }
  };

  const handleVoiceSend = (blob: Blob, durationSec: number) => {
    setVoiceRecording(false);
    onSendVoice(blob, durationSec);
  };

  return (
    <div className="flex items-end gap-2 p-3 border-t border-white/10 bg-black/40 backdrop-blur-sm">
      <button
        onClick={() => { const input = document.getElementById("msg-file-input"); input?.click(); }}
        title="Attach image"
        className="w-8 h-8 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center"
        aria-label="Attach image"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
        <input
          id="msg-file-input"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files!)}
        />
      </button>
      <button
        onClick={() => setShowEmoji(!showEmoji)}
        title="Emoji"
        className="w-8 h-8 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center"
        aria-label="Emoji picker"
      >
        😊
      </button>
      {showEmoji && (
        <div className="absolute bottom-[70px] left-3 w-48 bg-[#0b0b0d] border border-white/10 rounded-xl p-2 shadow-xl max-h-64 overflow-y-auto">
          {EMOJIS.map((em) => (
            <button key={em} onClick={() => handleEmoji(em)} className="w-8 h-8 rounded-lg hover:bg-white/10 text-lg flex items-center justify-center text-center">
              {em}
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a message"
        className="flex-1 resize-none bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:border-brand-blue focus:outline-none min-h-[20px] max-h-[120px] outline-none"
        onInput={adjustHeight}
      />
      {voiceRecording ? (
        <VoiceRecorder onSend={handleVoiceSend} autoStart />
      ) : text.trim() === "" ? (
        <button
          onClick={() => setVoiceRecording(true)}
          title="Voice note"
          className="w-8 h-8 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center"
          aria-label="Record voice note"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18v-6m0 0l6-3-6-3m0 0v6m0 6l-3 6 3 6" /></svg>
        </button>
      ) : (
        <button
          onClick={sendText}
          className="w-8 h-8 rounded-full bg-brand-blue text-white hover:bg-brand-blueDark transition-colors flex items-center justify-center"
          aria-label="Send"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
        </button>
      )}
    </div>
  );
}
