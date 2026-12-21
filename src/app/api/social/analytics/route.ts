import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getEntitlement } from "@/lib/entitlements";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = supabaseRequest();
  const user = await getRequestUser(auth);
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const entitlement = await getEntitlement(user.id);
  if (!entitlement.isPro) {
    return NextResponse.json({ error: "Pro subscription required" }, { status: 403 });
  }

  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "Service role not configured" }, { status: 503 });

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [posts, events, tips] = await Promise.all([
    db
      .from("posts")
      .select("like_count, repost_count, comment_count")
      .eq("author_id", user.id)
      .gte("created_at", since),
    db
      .from("conversion_events")
      .select("type, created_at")
      .eq("user_id", user.id)
      .gte("created_at", since),
    db
      .from("tips")
      .select("amount_cents, platform_fee_cents")
      .eq("creator_id", user.id)
      .eq("status", "succeeded")
      .gte("created_at", since),
  ]);

  const postRows = posts.data ?? [];
  const eventRows = events.data ?? [];
  const tipRows = tips.data ?? [];

  const byType: Record<string, number> = {};
  for (const row of eventRows) byType[row.type] = (byType[row.type] ?? 0) + 1;

  const seriesMap = new Map<string, { clicks: number; crossSellClicks: number }>();
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    seriesMap.set(day, { clicks: 0, crossSellClicks: 0 });
  }
  for (const row of eventRows) {
    const day = new Date(row.created_at).toISOString().slice(0, 10);
    const bucket = seriesMap.get(day);
    if (!bucket) continue;
    if (row.type === "click" || row.type === "cross_sell_click") bucket.clicks += 1;
    if (row.type === "cross_sell_click") bucket.crossSellClicks += 1;
  }

  return NextResponse.json({
    posts: {
      count: postRows.length,
      likes: postRows.reduce((sum, row) => sum + (row.like_count ?? 0), 0),
      reposts: postRows.reduce((sum, row) => sum + (row.repost_count ?? 0), 0),
      comments: postRows.reduce((sum, row) => sum + (row.comment_count ?? 0), 0),
    },
    conversions: {
      total: eventRows.length,
      byType,
    },
    tips: {
      count: tipRows.length,
      revenue: tipRows.reduce((sum, row) => sum + (row.amount_cents ?? 0), 0),
      platformRevenue: tipRows.reduce((sum, row) => sum + (row.platform_fee_cents ?? 0), 0),
    },
    series: [...seriesMap.entries()].map(([date, value]) => ({ date, ...value })),
  });
}