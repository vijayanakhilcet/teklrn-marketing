import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { enabledPlatforms, syndicateToPlatforms, type SyndicatablePost } from "@/lib/syndicate";
import { notifySearchEngines } from "@/lib/indexnow";

export const dynamic = "force-dynamic";

const MIN_ENGAGEMENT = Number(process.env.SYNDICATE_MIN_ENGAGEMENT ?? 5);
const BATCH = Number(process.env.SYNDICATE_BATCH ?? 20);

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;
  return req.nextUrl.searchParams.get("secret") === secret;
}

async function run(postLimit = BATCH, dry = false) {
  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "Supabase service role not configured" }, { status: 503 });

  const platforms = enabledPlatforms();
  if (platforms.length === 0) {
    return NextResponse.json({ synced: 0, skipped: "no syndication platforms configured" });
  }

  const { data: posts, error } = await db
    .from("posts")
    .select(
      "id, body, topic, author_name, author_username, created_at, like_count, repost_count, comment_count, is_paid",
    )
    .order("created_at", { ascending: false })
    .limit(postLimit);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: already, error: syncError } = await db
    .from("synced_posts")
    .select("post_id, platform");
  if (syncError) return NextResponse.json({ error: syncError.message }, { status: 500 });

  const done = new Set((already ?? []).map((r) => `${r.post_id}:${r.platform}`));
  const results: { postId: string; results: unknown[] }[] = [];

  for (const row of posts ?? []) {
    const post = row as SyndicatablePost;
    if (post.is_paid) continue;
    const engagement =
      (post.like_count ?? 0) + (post.repost_count ?? 0) * 2 + (post.comment_count ?? 0) * 3;
    if (engagement < MIN_ENGAGEMENT && !process.env.SYNDICATE_ALL) continue;

    const pending = platforms.filter((p) => !done.has(`${post.id}:${p}`));
    if (pending.length === 0) continue;

    if (dry) {
      results.push({ postId: post.id, results: pending.map((p) => ({ platform: p, ok: true, dry: true })) });
      continue;
    }

    const outcomes = await syndicateToPlatforms(post, pending);
    const successes = outcomes.filter((r) => r.ok);

    if (successes.length > 0) {
      const { error: upsertError } = await db.from("synced_posts").upsert(
        successes.map((r) => ({
          post_id: post.id,
          platform: r.platform,
          external_id: r.externalId ?? null,
        })),
        { onConflict: "post_id,platform" },
      );
      if (upsertError) console.error("synced_posts upsert error:", upsertError.message);
    }

    results.push({ postId: post.id, results: outcomes });
  }

  if (!dry && results.length > 0) {
    void notifySearchEngines(
      results
        .map((r) => r.postId)
        .slice(0, 50)
        .map((id) => `${process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com"}/social/post/${id}`),
    ).catch(() => {});
  }

  return NextResponse.json({ dry, synced: results.length, results, platforms });
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? BATCH);
  return run(limit, dry);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const postId = body?.postId as string | undefined;
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "Supabase service role not configured" }, { status: 503 });

  const { data: row, error } = await db
    .from("posts")
    .select(
      "id, body, topic, author_name, author_username, created_at, like_count, repost_count, comment_count, is_paid",
    )
    .eq("id", postId)
    .maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const platforms = enabledPlatforms();
  if (platforms.length === 0) return NextResponse.json({ error: "No platforms configured" }, { status: 400 });

  const outcomes = await syndicateToPlatforms(row as SyndicatablePost, platforms);
  const successes = outcomes.filter((r) => r.ok);
  if (successes.length > 0) {
    await db.from("synced_posts").upsert(
      successes.map((r) => ({ post_id: postId, platform: r.platform, external_id: r.externalId ?? null })),
      { onConflict: "post_id,platform" },
    );
  }

  return NextResponse.json({ postId, results: outcomes });
}