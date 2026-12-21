import { supabaseServer } from "@/lib/supabase";

export type Entitlement = {
  isPro: boolean;
  plan: string | null;
  proUntil: string | null;
};

export async function getEntitlement(userId: string): Promise<Entitlement> {
  const db = supabaseServer();
  if (!db) return { isPro: false, plan: null, proUntil: null };

  const { data: subs } = await db
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .eq("user_id", userId)
    .in("status", ["active", "trialing"])
    .order("created_at", { ascending: false })
    .limit(1);

  const sub = subs?.[0] ?? null;
  const subActive = Boolean(
    sub && (!sub.current_period_end || new Date(sub.current_period_end).getTime() > Date.now()),
  );

  const { data: profile } = await db
    .from("profiles")
    .select("pro_until")
    .eq("id", userId)
    .maybeSingle();

  const proUntil = (profile?.pro_until as string | null) ?? null;
  const profileActive = proUntil ? new Date(proUntil).getTime() > Date.now() : false;

  return {
    isPro: Boolean(subActive || profileActive),
    plan: subActive && sub ? sub.plan ?? "pro" : null,
    proUntil: subActive && sub ? sub.current_period_end : proUntil,
  };
}