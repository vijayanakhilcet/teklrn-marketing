import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!supabase) return NextResponse.json({ sponsorships: [] });

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("sponsorships")
    .select(
      "id, sponsor_name, sponsor_handle, sponsor_url, cta, body, image_url, budget_cents, daily_rate_cents, start_at, end_at",
    )
    .eq("status", "active")
    .lte("start_at", now)
    .or(`end_at.is.null,end_at.gt.${now}`)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    console.error("sponsorships fetch error:", error.message);
    return NextResponse.json({ sponsorships: [] });
  }

  return NextResponse.json({ sponsorships: data ?? [] });
}