import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Teklrn — AI coding agent and Teklrn Social live feed";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b0b0d",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: "#3b82f6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            T
          </div>
          <div style={{ color: "#ffffff", fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>
            TEKLRN
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ color: "#ffffff", fontSize: 84, fontWeight: 800, lineHeight: 1.05 }}>
            Build with AI.
          </div>
          <div style={{ color: "#3b82f6", fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>
            Plus a live social feed.
          </div>
          <div style={{ color: "#9ca3af", fontSize: 30, lineHeight: 1.35, maxWidth: 900 }}>
            500+ models, zero markup — and Teklrn Social refreshing every 10 minutes with
            videos that play as you scroll.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["VS Code", "JetBrains", "CLI", "teklrn.com/social"].map((chip) => (
            <div
              key={chip}
              style={{
                display: "flex",
                padding: "10px 20px",
                borderRadius: 999,
                border: "2px solid rgba(255,255,255,0.18)",
                color: "#d1d5db",
                fontSize: 22,
                fontWeight: 600,
              }}
            >
              {chip}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
