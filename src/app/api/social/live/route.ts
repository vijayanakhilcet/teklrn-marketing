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

/**
 * Opaque cursor encoding the keyset (created, id). The id tiebreaker keeps
 * posts that share a timestamp from being skipped or repeated. Legacy
 * timestamp-only cursors are still accepted.
 */
interface CursorPoint {
  time: number;
  id: string;
}

function encodeCursor(post: PostView): string {
  return `${post.created}|${post.id}`;
}

function decodeCursor(cursor: string): CursorPoint | null {
  const sep = cursor.lastIndexOf("|");
  if (sep <= 0) {
    const legacy = new Date(cursor).getTime();
    return Number.isNaN(legacy) ? null : { time: legacy, id: "" };
  }
  const time = new Date(cursor.slice(0, sep)).getTime();
  if (Number.isNaN(time)) return null;
  return { time, id: cursor.slice(sep + 1) };
}

function beforeCursor(post: PostView, point: CursorPoint): boolean {
  const time = new Date(post.created).getTime();
  if (time !== point.time) return time < point.time;
  if (!point.id) return true;
  return post.id < point.id;
}

function compareNewestFirst(a: PostView, b: PostView): number {
  const ta = new Date(a.created).getTime();
  const tb = new Date(b.created).getTime();
  if (ta !== tb) return tb - ta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

function parseExclude(raw: string | null): Set<string> {
  const ids = new Set<string>();
  if (!raw) return ids;
  for (const part of raw.split(",")) {
    const id = part.trim();
    if (id) ids.add(id);
  }
  return ids;
}

function respond(data: LivePageResponse, cacheControl: string) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": cacheControl },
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

  // Keyset pagination over a deterministic newest-first ordering. When the
  // client passes `exclude` (ids already rendered), the page is chosen from
  // the remaining posts; with no cursor that is the loop start (newest
  // unseen), so pagination wraps instead of ending when the aggregation is
  // exhausted. Excluded ids are filtered before the page slice so the
  // returned page never contains something the client already has.
  const exclude = parseExclude(url.searchParams.get("exclude"));
  // The feed contract is a newest-first window of up to 250 posts; cap the pool so
  // pagination and the client's 200-item render cap can't disagree.
  const ranked = all.slice().sort(compareNewestFirst).slice(0, 250);
  // Infinite fallback: never serve an empty pool. If filtering removes everything,
  // fall back to the full ranked set so the feed never dead-ends.
  const ordered = (exclude.size > 0 ? ranked.filter((p) => !exclude.has(p.id)) : ranked);
  const pool = ordered.length > 0 ? ordered : ranked;

  let start = 0;
  if (cursor) {
    const point = decodeCursor(cursor);
    if (!point) {
      // Corrupt cursor: serve the first page instead of terminating.
      start = 0;
    } else {
      let lo = 0;
      let hi = pool.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (beforeCursor(pool[mid], point)) hi = mid;
        else lo = mid + 1;
      }
      start = lo;
    }
  }

  // Wrap around if the cursor is past the end of the pool so the feed never
  // terminates — serve from the start of the pool again.
  if (start >= pool.length && pool.length > 0) {
    start = 0;
  }

  const page = pool.slice(start, start + limit);
  // If we somehow got an empty page, fall back to the first page of ranked.
  const finalPage = page.length > 0 ? page : ranked.slice(0, limit);
  const nextCursor = finalPage.length > 0 ? encodeCursor(finalPage[finalPage.length - 1]) : (ranked.length > 0 ? encodeCursor(ranked[ranked.length - 1]) : null);
  // hasMore is always true when there are posts, so the client never stops.
  const hasMore = ranked.length > 0;
  // Refresh the cache in the background when it's stale so new posts keep
  // flowing in for the next scroll.
  if (cacheState === "stale") {
    void computeLive().catch(() => {});
  }
  // Paginated responses are per-client (they carry the client's exclude
  // list), so they must not be shared by the CDN. The first page stays
  // cacheable for fast repeat visits.
  const cacheControl = cursor || exclude.size > 0
    ? "private, no-store"
    : "public, s-maxage=600, stale-while-revalidate=3600";

  return respond({ posts: finalPage, nextCursor, hasMore, cached: cacheState, generatedAt: new Date().toISOString() }, cacheControl);
}
