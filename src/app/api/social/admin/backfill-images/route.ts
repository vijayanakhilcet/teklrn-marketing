import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { postImageUrl } from "@/app/social/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

export async function GET(req: NextRequest) {
  if (!ADMIN_TOKEN) return NextResponse.json({ error: "ADMIN_TOKEN not set" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${ADMIN_TOKEN}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const apply = req.nextUrl.searchParams.get("apply") === "1";
  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "supabaseServer unavailable" }, { status: 500 });

  type Target = { id: string; topic: string; body: string };
  const targets: Target[] = [];
  let from = 0;
  const PAGE = 1000;
  while (from < 50000) {
    const { data, error } = await db
      .from("posts")
      .select("id, topic, body")
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const batch = data ?? [];
    for (const p of batch) targets.push({ id: p.id, topic: p.topic, body: p.body ?? "" });
    if (batch.length < PAGE) break;
    from += batch.length;
  }

  if (apply) {
    let updated = 0;
    const failures: string[] = [];
    for (const t of targets) {
      const url = await postImageUrl(t.topic, t.body.slice(0, 120));
      const { error: ue } = await db.from("posts").update({ img_url: url, img: "" }).eq("id", t.id);
      if (ue) failures.push(`${t.id}: ${ue.message}`); else updated++;
      await new Promise((r) => setTimeout(r, 700));
    }
    return NextResponse.json({ apply: true, scanned: targets.length, updated, failures });
  }
  return NextResponse.json({ apply: false, wouldUpdate: targets.length });
}