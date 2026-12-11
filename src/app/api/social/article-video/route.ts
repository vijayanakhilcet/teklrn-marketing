import { lookup } from "node:dns/promises";
import { NextResponse } from "next/server";
import { extractVideoFromHtml } from "@/lib/article-video";

// Server-side article fetcher: news article pages block browser CORS, so
// the client posts article URLs here and gets each article's OWN embedded
// video back (direct file or YouTube/Vimeo/Dailymotion embed URL).
// SSRF-guarded: http(s) only, no private/loopback/link-local targets
// (checked on the literal host, on DNS results, and after redirects).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_URLS = 20;
const MAX_BYTES = 1_200_000;
const FETCH_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 60 * 60 * 1000;

const cache = new Map<string, { video: string | null; ts: number }>();

function isPrivateIp(ip: string): boolean {
  const v4 = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a >= 224
    );
  }
  const low = ip.toLowerCase();
  return (
    low === "::1" ||
    low === "::" ||
    low.startsWith("fe8") ||
    low.startsWith("fe9") ||
    low.startsWith("fea") ||
    low.startsWith("feb") ||
    low.startsWith("fc") ||
    low.startsWith("fd")
  );
}

function assertLiteralPublic(u: URL): void {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("protocol");
  const host = u.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateIp(host)
  ) {
    throw new Error("private host");
  }
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("bad url");
  }
  assertLiteralPublic(u);

  const host = u.hostname.toLowerCase();
  const isLiteralIp = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":");
  if (isLiteralIp) return u; // already range-checked above

  const addrs = await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new Error("dns private");
  }
  return u;
}

async function fetchHtmlCapped(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 TeklrnSocial/1.0",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`http ${res.status}`);

  // Re-validate the final URL after redirects (literal checks only).
  try {
    assertLiteralPublic(new URL(res.url));
  } catch {
    throw new Error("redirect private");
  }

  if (!res.body) return (await res.text()).slice(0, MAX_BYTES);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let out = "";
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      out += decoder.decode(value, { stream: true });
      if (total >= MAX_BYTES) break;
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore
    }
  }
  return out;
}

async function videoForUrl(raw: string): Promise<string | null> {
  const hit = cache.get(raw);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.video;

  let video: string | null = null;
  try {
    const u = await assertPublicUrl(raw);
    const html = await fetchHtmlCapped(u.toString());
    video = extractVideoFromHtml(html, u.toString());
  } catch {
    video = null;
  }
  cache.set(raw, { video, ts: Date.now() });
  return video;
}

async function mapPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(size, items.length)) }, async () => {
      while (next < items.length) {
        const idx = next++;
        results[idx] = await fn(items[idx]!);
      }
    }),
  );
  return results;
}

export async function POST(req: Request) {
  let urls: string[];
  try {
    const body = (await req.json()) as { urls?: unknown };
    if (!Array.isArray(body.urls)) {
      return NextResponse.json({ error: "urls[] required" }, { status: 400 });
    }
    urls = Array.from(new Set(body.urls.filter((u): u is string => typeof u === "string"))).slice(0, MAX_URLS);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  const videosList = await mapPool(urls, 5, videoForUrl);
  const videos: Record<string, string | null> = {};
  urls.forEach((u, i) => {
    videos[u] = videosList[i] ?? null;
  });
  return NextResponse.json({ videos });
}
