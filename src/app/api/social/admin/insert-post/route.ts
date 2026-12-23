import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

export async function POST(req: NextRequest) {
  if (!ADMIN_TOKEN) return NextResponse.json({ error: "ADMIN_TOKEN not set" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${ADMIN_TOKEN}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "supabaseServer unavailable" }, { status: 500 });
  const body = await req.json();
  const { data, error } = await db.from("posts").insert(body).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true, post: data });
}