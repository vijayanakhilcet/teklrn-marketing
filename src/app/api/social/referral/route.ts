import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const auth = supabaseRequest();
    const user = await getRequestUser(auth);
    if (!user) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const code = body?.code as string | undefined;
    if (!code || !UUID_RE.test(code)) {
      return NextResponse.json({ error: "Invalid referral code" }, { status: 400 });
    }
    if (code.toLowerCase() === user.id.toLowerCase()) {
      return NextResponse.json({ error: "Cannot redeem your own referral" }, { status: 400 });
    }

    const db = supabaseServer();
    if (!db) {
      return NextResponse.json({ error: "Service role not configured" }, { status: 503 });
    }

    const { data: referrer, error: referrerError } = await db
      .from("profiles")
      .select("id")
      .eq("id", code)
      .maybeSingle();
    if (referrerError) return NextResponse.json({ error: referrerError.message }, { status: 500 });
    if (!referrer) return NextResponse.json({ error: "Referral code not found" }, { status: 404 });

    const { data: existing } = await db
      .from("referral_redemptions")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ success: true, already: true, xpBonus: 0, proTrial: false });
    }

    const { error: insertError } = await db.from("referral_redemptions").insert({
      user_id: user.id,
      referrer_id: code,
      code,
    });
    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ success: true, already: true, xpBonus: 0, proTrial: false });
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    await db.from("profiles").update({ referred_by: code }).eq("id", user.id);

    const { data: active } = await db
      .from("subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .in("status", ["active", "trialing"])
      .limit(1)
      .maybeSingle();

    let proTrial = false;
    if (!active) {
      const periodEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const { error: subError } = await db.from("subscriptions").insert({
        user_id: user.id,
        plan: "pro_trial",
        status: "trialing",
        current_period_end: periodEnd,
      });
      proTrial = !subError;
    }

    return NextResponse.json({
      success: true,
      already: false,
      proTrial,
      xpBonus: 100,
      referrer: code,
    });
  } catch (err) {
    console.error("Referral claim error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}