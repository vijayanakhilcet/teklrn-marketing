"use client";

import { useState, useEffect, useRef, useCallback } from "react";

type VoiceRecorderProps = {
  onSend: (blob: Blob, durationSec: number) => void;
  disabled?: boolean;
  autoStart?: boolean;
};

const BAR_COUNT = 24;

export default function VoiceRecorder({ onSend, disabled = false, autoStart = false }: VoiceRecorderProps) {
  const [state, setState] = useState<"idle" | "recording" | "preview">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [previewTime, setPreviewTime] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const previewTimerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const barsRef = useRef<HTMLDivElement[]>([]);
  const animRef = useRef<number>(0);
  const startedRef = useRef(false);

  const cancelAnimation = useCallback(() => { cancelAnimationFrame(animRef.current); }, []);

  const animateWaveform = useCallback(() => {
    const now = Date.now();
    barsRef.current.forEach((bar, i) => {
      if (!bar) return;
      const h = Math.max(4, 6 + Math.sin(now / 150 + i) * 10 + Math.cos(now / 200 + i * 2) * 8);
      bar.style.height = `${h}px`;
      bar.style.opacity = String(0.4 + Math.abs(Math.sin(now / 120 + i)) * 0.6);
    });
    animRef.current = requestAnimationFrame(animateWaveform);
  }, []);

  useEffect(() => {
    if (autoStart && !startedRef.current && !disabled) {
      startedRef.current = true;
      beginRecording();
    }
    return () => {
      cancelAnimation();
      if (audioRef.current) audioRef.current.pause();
      clearInterval(timerRef.current);
      clearInterval(previewTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
    };
  }, [autoStart, disabled, cancelAnimation]);

  const beginRecording = async () => {
    if (disabled) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        setState("preview");
        setPreviewDuration(durationSec);
        setPreviewTime(0);
        setPreviewPlaying(true);
        const url = URL.createObjectURL(blob);
        const a = new Audio(url);
        a.onloadedmetadata = () => setPreviewDuration(a.duration || durationSec);
        a.ontimeupdate = () => setPreviewTime(a.currentTime);
        a.onended = () => { setPreviewPlaying(false); setPreviewTime(0); };
        audioRef.current = a;
        a.play().catch(() => {});
      };
      recorder.start(100);
      startTimeRef.current = Date.now();
      setElapsed(0);
      setState("recording");
      cancelAnimation();
      animRef.current = requestAnimationFrame(animateWaveform);
      timerRef.current = setInterval(() => setElapsed((Date.now() - startTimeRef.current) / 1000), 100);
    } catch {
      setState("idle");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    clearInterval(timerRef.current);
    cancelAnimation();
  };

  const discard = () => {
    setPreviewPlaying(false);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    clearInterval(previewTimerRef.current);
    setState("idle");
    setPreviewTime(0);
    setPreviewDuration(0);
    chunksRef.current = [];
    startedRef.current = false;
  };

  const send = () => {
    setPreviewPlaying(false);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    const blob = new Blob(chunksRef.current, { type: "audio/webm" });
    const sec = previewDuration || Math.max(1, Math.round(elapsed));
    onSend(blob, sec);
    setState("idle");
    chunksRef.current = [];
    startedRef.current = false;
  };

  const format = (t: number) => {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="flex items-center gap-2">
      {state === "idle" ? (
        <button
          onClick={beginRecording}
          disabled={disabled}
          title="Voice note"
          aria-label="Record voice note"
          className="flex-shrink-0 w-8 h-8 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18v-6m0 0l6-3-6-3m0 0v6m0 6l-3 6 3 6" /></svg>
        </button>
      ) : state === "recording" ? (
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-red-400">{format(elapsed)}</span>
          <div className="flex items-end gap-0.5 h-6 w-[140px]" ref={(el) => {
            if (el) barsRef.current = Array.from(el.children) as HTMLDivElement[];
          }}>
            {[...Array(BAR_COUNT)].map((_, i) => (
              <div key={i} className="w-full bg-red-400 rounded-t-sm" style={{ height: "8px", opacity: "0.8" }} />
            ))}
          </div>
          <button
            onClick={stopRecording}
            title="Stop recording"
            className="flex-shrink-0 w-7 h-7 rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors flex items-center justify-center p-1"
            aria-label="Stop recording"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
          </button>
          <button
            onClick={() => { stopRecording(); setState("idle"); chunksRef.current = []; startedRef.current = false; }}
            title="Cancel"
            className="text-white/60 hover:text-white transition-colors"
            aria-label="Cancel recording"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPreviewPlaying((p) => { if (!p) audioRef.current?.play().catch(() => {}); else audioRef.current?.pause(); return !p; })}
            title="Preview"
            className="w-7 h-7 rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center p-1"
            aria-label={previewPlaying ? "Pause preview" : "Play preview"}
          >
            {previewPlaying ? (
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.12-2.128a1 1 0 00-1.48.868v5.52c0 .61.37 1.13.91 1.41l3.12 2.128a1 1 0 001.48-.868V12.03c0-.61-.37-1.13-.91-1.41z" /></svg>
            ) : (
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.12-2.128a1 1 0 00-1.48.868v5.52c0 .61.37 1.13.91 1.41l3.12 2.128a1 1 0 001.48-.868V12.03c0-.61-.37-1.13-.91-1.41z" /></svg>
            )}
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1 text-[10px] text-gray-400 mb-0.5">
              <span>{format(previewTime)}</span> <span className="text-gray-600">/</span> <span>{format(previewDuration)}</span>
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-brand-blue transition-all duration-100" style={{ width: previewDuration ? (previewTime / previewDuration) * 100 : 0 }} />
            </div>
          </div>
          <button
            onClick={send}
            disabled={previewDuration <= 0}
            title="Send voice note"
            className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-blue text-white hover:bg-brand-blueDark transition-colors disabled:opacity-40 flex items-center justify-center"
            aria-label="Send voice note"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
          </button>
          <button
            onClick={discard}
            title="Cancel"
            className="text-white/60 hover:text-white transition-colors"
            aria-label="Discard voice note"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
