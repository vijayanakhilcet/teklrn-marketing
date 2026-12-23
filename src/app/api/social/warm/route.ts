import { NextRequest, NextResponse } from "next/server";
import { computeLive } from "@/lib/live-cache";

const REFILL_THRESHOLD = 20; // trigger a refill batch when the pool drops below this

// 10-minute warmer: forces a fresh /social aggregation ahead of visitors so
// pages always paint from cache. Pinged by GitHub Actions on a */10 schedule
// (Vercel Hobby cron is limited to once/day) with the CRON_SECRET bearer.
// Also self-fetches /api/social/live afterwards so the edge cache carries
// the new cycle under the public URL.
// Queue-depth trigger: when the aggregated live pool falls below
// REFILL_THRESHOLD, fire a background generation batch so the pool is
// replenished before visitors hit it (best-effort, non-blocking).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

const started = Date.now();
    try {
      const posts = await computeLive();

      // Queue-depth trigger: if the pool is below the refill threshold,
      // fire a background generation batch (brand posts + AI) so the buffer
      // refills before visitors hit a wall. Non-blocking; failures ignored.
      if (posts.length < REFILL_THRESHOLD) {
        void fetch(`${req.url.replace(/warm$/, "generate")}?count=5&useAI=false`).catch(() => {});
      }

    // Prime the edge cache for the public feed URL (best-effort: the module
    // cache above is the source of truth, CDN priming is a bonus).
    try {
      const liveUrl = new URL("/api/social/live", req.url).toString();
      await fetch(liveUrl, { signal: AbortSignal.timeout(15000) });
    } catch {
      // Non-fatal: stale-while-revalidate still serves instantly.
    }

    return NextResponse.json(
      {
        ok: true,
        posts: posts.length,
        tookMs: Date.now() - started,
        generatedAt: new Date().toISOString(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("Live warm failed:", err);
    return NextResponse.json(
      { ok: false, error: "Warm failed", tookMs: Date.now() - started },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
