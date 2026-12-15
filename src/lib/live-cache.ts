import { fetchLive } from "@/app/social/live";
import type { PostView } from "@/lib/social-store";

// Shared aggregation cache for the /social feed, on a 10-minute cycle:
//   - module cache (10 min) with single-flight recompute, so concurrent
//     visitors (and the cron warmer) share one aggregation;
//   - stale cache is served instantly while a recompute runs;
//   - the live route's edge Cache-Control (s-maxage + SWR) serves most
//     loads from cache, so the page paints immediately on arrival.
// A scheduled warmer (see /api/social/warm) forces a recompute every
// 10 minutes so the cached cycle is always fresh, never computed on demand
// in front of a visitor.

export const LIVE_TTL_MS = 10 * 60 * 1000;

let cache: { posts: PostView[]; ts: number } | null = null;
let inflight: Promise<PostView[]> | null = null;

export function getCachedLive(): { posts: PostView[]; ts: number } | null {
  return cache;
}

// Recompute now (joining an in-flight run if one exists) and refresh the
// cache timestamp. Used by the live route on cache miss and by the warmer.
export function computeLive(): Promise<PostView[]> {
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
