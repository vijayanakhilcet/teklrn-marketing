"use client";
import { useState } from "react";

export default function HookPost() {
  const [votes, setVotes] = useState<number[]>([0, 0]);
  const [voted, setVoted] = useState<number | null>(null);
  const [tldrOpen, setTldrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState(0);
  const total = votes[0] + votes[1];
  const vote = (i: number) => {
    if (voted !== null) return;
    setVotes((v) => { const n = [...v]; n[i] += 1; return n; });
    setVoted(i);
  };
  const copy = async () => {
    try { await navigator.clipboard?.writeText("npm run dev"); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const steps = ["1/4 · Hook", "2/4 · Build", "3/4 · Ship", "4/4 · Measure"];
  return (
    <div style={{ border: "1px solid rgba(59,130,246,0.4)", borderRadius: 12, padding: 12, background: "rgba(11,11,13,0.6)", marginBottom: 12 }}>
      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>🔥 Hook: Ship faster with AI</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        {["Ship it", "Refactor first"].map((o, i) => (
          <button key={o} onClick={() => vote(i)} style={{ flex: 1, height: 32, fontSize: 12, borderRadius: 8, border: "1px solid #3b82f6", background: voted === i ? "#3b82f6" : "transparent", color: "#fff", cursor: "pointer" }}>
            {o} {voted !== null ? ` ${Math.round((votes[i] / Math.max(total, 1)) * 100)}%` : ""}
          </button>
        ))}
      </div>
      {voted !== null && <div style={{ fontSize: 11, color: "#9ca3af", marginBottom: 8 }}>+10 XP · {total} votes</div>}
      <button onClick={() => setTldrOpen((o) => !o)} style={{ fontSize: 12, color: "#3b82f6", background: "transparent", border: "none", cursor: "pointer", padding: 0, marginBottom: 6 }}>
        {tldrOpen ? "Hide" : "Show"} 3-Bullet TL;DR
      </button>
      {tldrOpen && (
        <ul style={{ fontSize: 12, color: "#cbd5e1", margin: "0 0 8px 16px", padding: 0 }}>
          <li>Ships 3x faster with AI assist</li>
          <li>Less context switching</li>
          <li>Better DX out of the box</li>
        </ul>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <code style={{ flex: 1, fontSize: 11, background: "#0b0b0d", padding: "4px 8px", borderRadius: 6, color: "#22d3ee", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>npm run dev</code>
        <button onClick={copy} style={{ height: 28, padding: "0 10px", fontSize: 11, borderRadius: 6, background: "#1f2937", color: "#fff", border: "1px solid #374151", cursor: "pointer" }}>
          {copied ? "Copied! +5 XP" : "Copy"}
        </button>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 11, color: "#9ca3af" }}>{steps[step]}</span>
        <button onClick={() => setStep((s) => Math.min(s + 1, steps.length - 1))} style={{ fontSize: 11, color: "#3b82f6", background: "transparent", border: "none", cursor: "pointer" }}>Next →</button>
      </div>
    </div>
  );
}
