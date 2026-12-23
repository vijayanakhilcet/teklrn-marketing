import { NextResponse } from "next/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 100;

interface SeedPost {
  id: string;
  author: Record<string, unknown>;
  topic: string;
  img: string;
  media: string[];
  body: string;
  created: string;
  likeCount: number;
  repostCount: number;
  commentCount: number;
  liked: boolean;
  reposted: boolean;
}

interface SeedFile {
  profiles: Record<string, unknown>[];
  posts: SeedPost[];
  generatedAt: string;
}

let cached: SeedFile | null = null;
function loadSeed(): SeedFile {
  if (cached) return cached;
  const path = join(process.cwd(), "public", "social-seed.json");
  const raw = readFileSync(path, "utf8");
  cached = JSON.parse(raw) as SeedFile;
  return cached;
}

function encodeCursor(p: SeedPost): string {
  return `${p.created}|${p.id}`;
}

function decodeCursor(c: string): { time: number; id: string } | null {
  const sep = c.lastIndexOf("|");
  if (sep <= 0) {
    const t = new Date(c).getTime();
    return Number.isNaN(t) ? null : { time: t, id: "" };
  }
  const t = new Date(c.slice(0, sep)).getTime();
  if (Number.isNaN(t)) return null;
  return { time: t, id: c.slice(sep + 1) };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const cursor = url.searchParams.get("cursor") || undefined;

  let seed: SeedFile;
  try {
    seed = loadSeed();
  } catch {
    return NextResponse.json({ posts: [], nextCursor: null, hasMore: false, error: "seed not available" }, { status: 500 });
  }

  const ordered = seed.posts.slice().sort((a, b) => {
    const ta = new Date(a.created).getTime();
    const tb = new Date(b.created).getTime();
    if (ta !== tb) return tb - ta;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });

  let start = 0;
  if (cursor) {
    const point = decodeCursor(cursor);
    if (point) {
      let lo = 0, hi = ordered.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        const t = new Date(ordered[mid].created).getTime();
        const before = t !== point.time ? t < point.time : (!point.id || ordered[mid].id < point.id);
        if (before) hi = mid; else lo = mid + 1;
      }
      start = lo;
    }
  }

  const page = ordered.slice(start, start + limit);
  const nextCursor = page.length > 0 ? encodeCursor(page[page.length - 1]) : null;
  const hasMore = start + page.length < ordered.length;

  return NextResponse.json(
    { posts: page, nextCursor, hasMore, total: ordered.length, cached: "seed" },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
  );
}