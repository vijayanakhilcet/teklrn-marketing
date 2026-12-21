import { NextResponse } from "next/server";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";

export async function GET() {
  const auth = supabaseRequest();
  const user = await getRequestUser(auth);
  if (!user || !auth) {
    return NextResponse.json({ isPro: false, plan: null, proUntil: null });
  }

  const { data: subs } = await auth
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .eq("user_id", user.id)
    .in("status", ["active", "trialing"])
    .order("created_at", { ascending: false })
    .limit(1);

  const sub = subs?.[0] ?? null;
  const subActive = Boolean(
    sub && (!sub.current_period_end || new Date(sub.current_period_end).getTime() > Date.now()),
  );

  const { data: profile } = await auth
    .from("profiles")
    .select("pro_until")
    .eq("id", user.id)
    .maybeSingle();

  const proUntil = (profile?.pro_until as string | null) ?? null;
  const profileActive = proUntil ? new Date(proUntil).getTime() > Date.now() : false;

  return NextResponse.json({
    isPro: Boolean(subActive || profileActive),
    plan: subActive && sub ? sub.plan ?? "pro" : null,
    proUntil: subActive && sub ? sub.current_period_end : proUntil,
  });
}