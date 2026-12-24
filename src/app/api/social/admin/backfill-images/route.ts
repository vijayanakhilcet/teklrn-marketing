import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { fetchPixabayImages } from "@/app/social/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function bestPixabayUrl(topic: string): Promise<string | null> {
  // Try full topic first
  const imgs = await fetchPixabayImages(topic, 3);
  if (imgs.length > 0) return imgs[0];

  // Broaden to first word
  const broad = topic.split(/\s+/)[0];
  if (broad && broad !== topic) {
    const imgs2 = await fetchPixabayImages(broad, 3);
    if (imgs2.length > 0) return imgs2[0];
  }

  // Try topic with common suffixes
  for (const suffix of [" news", " world", " today"]) {
    const imgs3 = await fetchPixabayImages(`${topic}${suffix}`, 3);
    if (imgs3.length > 0) return imgs3[0];
    await sleep(700);
  }

  return null;
}

export async function GET(req: NextRequest) {
  try {
    if (!ADMIN_TOKEN) return NextResponse.json({ error: "ADMIN_TOKEN not set" }, { status: 500 });
    if (req.headers.get("authorization") !== `Bearer ${ADMIN_TOKEN}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const apply = req.nextUrl.searchParams.get("apply") === "1";
    const db = supabaseServer();
    if (!db) return NextResponse.json({ error: "supabaseServer unavailable" }, { status: 500 });

    type Target = { id: string; topic: string; cur: string };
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
        targets.push({
          id: p.id,
          topic: p.topic,
          cur: (p.img_url || p.img || "").slice(0, 60),
        });
      }
      if (batch.length < PAGE) break;
      from += batch.length;
    }

    if (!apply) {
      return NextResponse.json({ apply: false, wouldUpdate: targets.length, total: targets.length });
    }

    let updated = 0;
    let skipped = 0;
    const failures: string[] = [];
    const results: Array<{ id: string; topic: string; url?: string; error?: string }> = [];

    for (const t of targets) {
      try {
        const url = await bestPixabayUrl(t.topic);
        if (!url) {
          skipped++;
          results.push({ id: t.id, topic: t.topic, error: "no pixabay result" });
          await sleep(700);
          continue;
        }
        const { error: ue } = await db.from("posts").update({ img_url: url, img: "" }).eq("id", t.id);
        if (ue) {
          failures.push(`${t.id}: ${ue.message}`);
          results.push({ id: t.id, topic: t.topic, error: ue.message });
        } else {
          updated++;
          results.push({ id: t.id, topic: t.topic, url });
        }
      } catch (e) {
        failures.push(`${t.id}: ${String(e)}`);
        results.push({ id: t.id, topic: t.topic, error: String(e) });
      }
      await sleep(700);
    }

    return NextResponse.json({
      apply: true,
      scanned: targets.length,
      updated,
      skipped,
      failures,
      results: results.slice(0, 30),
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}