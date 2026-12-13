import { NextResponse } from "next/server";
import { fetchLive } from "@/app/social/live";
import type { PostView } from "@/lib/social-store";

// Aggregated /social feed, computed once per TTL on the server instead of
// in every visitor's browser:
//   - module cache (10 min) with single-flight recompute, so concurrent
//     visitors share one aggregation;
//   - stale cache is served instantly while a recompute runs;
//   - Cache-Control lets the edge serve it (s-maxage + SWR), so the page
//     paints from cache on most loads.
//
// The client still paints its localStorage cache first and swaps this in.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TTL_MS = 10 * 60 * 1000;

let cache: { posts: PostView[]; ts: number } | null = null;
let inflight: Promise<PostView[]> | null = null;

function compute(): Promise<PostView[]> {
  if (!inflight) {
    inflight = fetchLive()
      .then((posts) => {
        cache = { posts, ts: Date.now() };
        return posts;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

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
  if (!fresh && cache && Date.now() - cache.ts < TTL_MS) {
    return respond(cache.posts, "fresh");
  }
  if (!fresh && cache) {
    // Serve stale instantly; refresh in the background (single-flight).
    void compute().catch(() => {});
    return respond(cache.posts, "stale");
  }
  try {
    const posts = await compute();
    return respond(posts, fresh ? "recomputed" : "computed");
  } catch (err) {
    console.error("Live aggregation failed:", err);
    return NextResponse.json(
      { posts: [], cached: "error" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
