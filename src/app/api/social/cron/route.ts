import { NextRequest, NextResponse } from "next/server";
import { supabase, supabaseServer } from "@/lib/supabase";

const CRON_SECRET = process.env.CRON_SECRET || "dev-secret-change-in-production";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    // Call the generate endpoint internally
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com";
    const response = await fetch(`${baseUrl}/api/social/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count: 3 }),
    });

    const result = await response.json();

    // Clean up old posts (keep last 1000)
    const { error: deleteError } = await (supabaseServer() ?? supabase)
      .from("posts")
      .delete()
      .neq("id", "0")
      .lt("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

    if (deleteError) {
      console.error("Cleanup error:", deleteError);
    }

    return NextResponse.json({
      success: true,
      generated: result.generated,
      cleaned: !deleteError,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Cron error:", err);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}