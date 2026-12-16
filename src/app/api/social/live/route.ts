import { NextResponse } from "next/server";
import { computeLive, getCachedLive, LIVE_TTL_MS } from "@/lib/live-cache";
import type { PostView } from "@/lib/social-store";

// Aggregated /social feed, refreshed on a 10-minute server cycle. Supports
// cursor-based pagination so the client only downloads the first batch
// (15 posts) on initial load and fetches more on demand as the user
// scrolls. The module cache holds the full aggregation; each request slices
// a page from it, so concurrent visitors and the warmer share one compute.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 100;

interface LivePageResponse {
  posts: PostView[];
  nextCursor: string | null;
  hasMore: boolean;
  cached: string;
  generatedAt: string;
}

function respond(data: LivePageResponse) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const fresh = url.searchParams.get("fresh") === "1";
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const cursor = url.searchParams.get("cursor") || undefined;

  let all: PostView[];
  let cacheState: string;

  const cached = getCachedLive();
  if (!fresh && cached && Date.now() - cached.ts < LIVE_TTL_MS) {
    all = cached.posts;
    cacheState = "fresh";
  } else if (!fresh && cached) {
    // Serve stale instantly; refresh in the background (single-flight).
    void computeLive().catch(() => {});
    all = cached.posts;
    cacheState = "stale";
  } else {
    all = await computeLive();
    cacheState = fresh ? "recomputed" : "computed";
  }

  // Keyset pagination: newest-first, return items strictly older than cursor.
  let filtered = all;
  if (cursor) {
    const cursorTime = new Date(cursor).getTime();
    if (!Number.isNaN(cursorTime)) {
      filtered = all.filter((p) => new Date(p.created).getTime() < cursorTime);
    }
  }

  const page = filtered.slice(0, limit);
  const nextCursor = page.length > 0 ? page[page.length - 1].created : null;
  const hasMore = nextCursor != null && filtered.length > limit;

  return respond({ posts: page, nextCursor, hasMore, cached: cacheState, generatedAt: new Date().toISOString() });
}
