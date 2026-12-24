import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

export async function POST(req: NextRequest) {
  try {
    if (!ADMIN_TOKEN) return NextResponse.json({ error: "ADMIN_TOKEN not set" }, { status: 500 });
    if (req.headers.get("authorization") !== `Bearer ${ADMIN_TOKEN}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const db = supabaseServer();
    if (!db) return NextResponse.json({ error: "supabaseServer unavailable" }, { status: 500 });
    const { id, img_url, source_link } = await req.json();
    const update: Record<string, string> = { img_url };
    if (source_link) update.source_link = source_link;
    const { error } = await db.from("posts").update(update).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}