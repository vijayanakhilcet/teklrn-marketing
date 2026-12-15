import { NextResponse } from "next/server";
import { computeLive, getCachedLive, LIVE_TTL_MS } from "@/lib/live-cache";
import type { PostView } from "@/lib/social-store";

// Aggregated /social feed, refreshed on a 10-minute server cycle instead of
// in every visitor's browser (see @/lib/live-cache):
//   - module cache (10 min) with single-flight recompute, so concurrent
//     visitors share one aggregation;
//   - stale cache is served instantly while a recompute runs;
//   - Cache-Control lets the edge serve it (s-maxage=600 + SWR), so the page
//     paints from cache on most loads;
//   - /api/social/warm forces a recompute every 10 minutes, so visitors
//     essentially never trigger (or wait on) a cold aggregation.
//
// The client still paints its localStorage cache first and swaps this in.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function respond(posts: PostView[], cacheState: string) {
  return NextResponse.json(
    { posts, cached: cacheState, generatedAt: new Date().toISOString() },
    {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
      },
    },
  );
}

export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  const cached = getCachedLive();
  if (!fresh && cached && Date.now() - cached.ts < LIVE_TTL_MS) {
    return respond(cached.posts, "fresh");
  }
  if (!fresh && cached) {
    // Serve stale instantly; refresh in the background (single-flight).
    void computeLive().catch(() => {});
    return respond(cached.posts, "stale");
  }
  try {
    const posts = await computeLive();
    return respond(posts, fresh ? "recomputed" : "computed");
  } catch (err) {
    console.error("Live aggregation failed:", err);
    return NextResponse.json(
      { posts: [], cached: "error" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
