import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase-auth";

export async function POST() {
  try {
    const supabase = createAuthClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Sign out error:", err);
    return NextResponse.json({ error: "Failed to sign out" }, { status: 500 });
  }
}
