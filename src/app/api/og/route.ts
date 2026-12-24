import { NextResponse } from "next/server";

function esc(s?: string | null) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const title = esc(searchParams.get("title")) || "Teklrn Social";
    const author = esc(searchParams.get("author")) || "Creator";
    const topic = esc(searchParams.get("topic")) || "#tech";
    const body = esc(searchParams.get("body")) || "";
    const width = 1200;
    const height = 630;

    const wrap = (text: string, maxChars: number) => {
      const words = text.split(" ");
      const lines: string[] = [];
      let cur = "";
      for (const w of words) {
        const t = cur ? cur + " " + w : w;
        if (t.length <= maxChars) cur = t;
        else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      return lines.slice(0, 4);
    };

    const titleLines = wrap(title, 34);
    const bodyLines = body ? wrap(body, 48).slice(0, 3) : [];

    const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="50%" stop-color="#8b5cf6"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="#0b0b0d"/>
  <rect x="0" y="0" width="${width}" height="10" fill="url(#g)"/>
  <text x="60" y="130" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="48" font-weight="800" fill="#ffffff" letter-spacing="-0.5">${titleLines.join("&#10;")}</text>
  ${bodyLines.map((l, i) => `<text x="60" y="${220 + i * 44}" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="26" fill="#cbd5e1">${l}</text>`).join("")}
  <rect x="60" y="${bodyLines.length ? 360 : 180}" width="140" height="34" rx="17" fill="#111827" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="130" y="${bodyLines.length ? 388 : 208}" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="16" font-weight="700" fill="#3b82f6" text-anchor="middle">${topic}</text>
  <text x="60" y="${height - 40}" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="18" fill="#9ca3af">by ${author}</text>
  <text x="${width - 240}" y="${height - 40}" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="18" fill="#9ca3af" text-anchor="end">Teklrn Social · teklrn.com</text>
</svg>
`.trim();

    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("error", { status: 500 });
  }
}
