import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { postImageUrl } from "@/app/social/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

// One-off backfill: give every post whose image field is not a valid http(s)
// URL (keyword placeholder or empty) a high-resolution topic image.
// Idempotent — only touches invalid ones. Dry-run by default; ?apply=1 writes.
// Protected by ADMIN_TOKEN bearer.
export async function GET(req: NextRequest) {
  if (!ADMIN_TOKEN) return NextResponse.json({ error: "ADMIN_TOKEN not set" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${ADMIN_TOKEN}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const apply = req.nextUrl.searchParams.get("apply") === "1";
  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "supabaseServer unavailable" }, { status: 500 });

  const valid = (u?: string | null) => /^https?:\/\//i.test((u ?? "").trim());
  type Target = { id: string; topic: string; body: string; cur: string };
  const targets: Target[] = [];
  let from = 0;
  const PAGE = 1000;
  while (from < 50000) {
    const { data, error } = await db
      .from("posts")
      .select("id, topic, img, img_url, body")
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const batch = data ?? [];
    for (const p of batch) {
      if (!valid(p.img_url) && !valid(p.img)) {
        targets.push({ id: p.id, topic: p.topic, body: p.body ?? "", cur: (p.img_url || p.img || "").slice(0, 60) });
      }
    }
    if (batch.length < PAGE) break;
    from += batch.length;
  }

  if (apply) {
    let updated = 0;
    const failures: string[] = [];
    for (const t of targets) {
      const url = postImageUrl(t.topic, t.body.slice(0, 120));
      const { error: ue } = await db.from("posts").update({ img_url: url, img: "" }).eq("id", t.id);
      if (ue) failures.push(`${t.id}: ${ue.message}`); else updated++;
    }
    return NextResponse.json({ apply: true, scanned: targets.length, updated, failures });
  }

  return NextResponse.json({
    apply: false,
    wouldUpdate: targets.length,
    sample: targets.slice(0, 20).map((t) => ({
      id: t.id,
      topic: t.topic,
      current: t.cur,
      planned: postImageUrl(t.topic, t.body.slice(0, 120)),
    })),
  });
}