import { ImageResponse } from "next/og";

function esc(s?: string | null) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const title = esc(searchParams.get("title")) || "Teklrn Social";
    const author = esc(searchParams.get("author")) || "Creator";
    const topic = esc(searchParams.get("topic")) || "#tech";
    const body = esc(searchParams.get("body")) || "";

    return new ImageResponse(
      (
        <div
          style={{
            width: 1200,
            height: 630,
            background: "#0b0b0d",
            color: "#ffffff",
            fontFamily: "system-ui",
            display: "flex",
            flexDirection: "column",
            padding: 60,
          }}
        >
          <div style={{ height: 10, width: "100%", background: "linear-gradient(135deg,#3b82f6,#8b5cf6,#f59e0b)" }} />
          <div
            style={{
              marginTop: 40,
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.15,
              color: "#ffffff",
              letterSpacing: "-0.5px",
            }}
          >
            {title}
          </div>
          {body ? (
            <div style={{ marginTop: 28, fontSize: 28, color: "#cbd5e1", maxWidth: 1000 }}>
              {body.slice(0, 180)}
            </div>
          ) : null}
          <div style={{ marginTop: "auto", fontSize: 22, color: "#9ca3af", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>by {author}</span>
            <span>Teklrn Social · teklrn.com</span>
          </div>
          <div style={{ marginTop: 24, height: 32, width: 150, borderRadius: 16, border: "2px solid #3b82f6", background: "#111827" }} />
          <div style={{ marginTop: 4, height: 16, width: 110, borderRadius: 8, border: "1px solid #3b82f6", background: "#0b0b0d" }} />
          <div style={{ color: "#3b82f6", fontWeight: 700, fontSize: 18, marginTop: 2 }}>{topic}</div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  } catch {
    return new Response("error", { status: 500 });
  }
}
