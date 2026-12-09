type Cover = { from: string; to: string; glyph: string };

const covers: Record<string, Cover> = {
  AI: { from: "#3b82f6", to: "#9b72f2", glyph: "🤖" },
  Tech: { from: "#06b6d4", to: "#3b82f6", glyph: "💻" },
  Science: { from: "#10b981", to: "#84cc16", glyph: "🔬" },
  Space: { from: "#6366f1", to: "#a855f7", glyph: "🚀" },
  Finance: { from: "#22c55e", to: "#0ea5e9", glyph: "📈" },
  Sports: { from: "#f59e0b", to: "#ef4444", glyph: "🏆" },
  Gaming: { from: "#8b5cf6", to: "#ec4899", glyph: "🎮" },
  Music: { from: "#ec4899", to: "#f97316", glyph: "🎵" },
  Climate: { from: "#84cc16", to: "#10b981", glyph: "🌍" },
  World: { from: "#0ea5e9", to: "#6366f1", glyph: "🌐" },
  Local: { from: "#f43f5e", to: "#f59e0b", glyph: "📍" },
};

const fallback: Cover = { from: "#3b82f6", to: "#9b72f2", glyph: "✨" };

// Deterministic gradient cover image (SVG data URI) for an event topic.
export function coverImage(topic: string, seed = 0): string {
  const c = covers[topic] ?? fallback;
  const angle = (seed % 4) * 45;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
  <defs>
    <linearGradient id="g" gradientTransform="rotate(${angle} .5 .5)">
      <stop offset="0" stop-color="${c.from}"/>
      <stop offset="1" stop-color="${c.to}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="400" fill="url(#g)"/>
  <circle cx="120" cy="90" r="140" fill="#ffffff" opacity="0.08"/>
  <circle cx="700" cy="330" r="180" fill="#ffffff" opacity="0.08"/>
  <text x="400" y="215" font-size="150" text-anchor="middle" dominant-baseline="middle">${c.glyph}</text>
  <text x="40" y="360" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff" opacity="0.9">${topic}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}