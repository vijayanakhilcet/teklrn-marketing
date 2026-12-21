import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED = new Set([
  "impression",
  "click",
  "cross_sell_click",
  "affiliate_click",
  "tip",
  "upgrade",
]);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const type = String(body.type ?? "");
  const postId = body.postId ? String(body.postId) : null;
  const payload = body.payload && typeof body.payload === "object" ? body.payload : {};

  if (!ALLOWED.has(type)) {
    return NextResponse.json({ error: "Invalid event type" }, { status: 400 });
  }
  if (postId && !UUID_RE.test(postId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const db = supabaseServer();
  if (!db) return NextResponse.json({ ok: true, skipped: true });

  const auth = supabaseRequest();
  const user = await getRequestUser(auth);

  const { error } = await db.from("conversion_events").insert({
    user_id: user?.id ?? null,
    post_id: postId,
    type,
    payload,
  });

  if (error) {
    console.error("conversion_events insert error:", error.message);
    return NextResponse.json({ error: "Could not record event" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}