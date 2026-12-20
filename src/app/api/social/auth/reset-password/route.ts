import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const supabase = createAuthClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const body = await req.json();
    const email = body?.email;
    if (typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }

    const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com"}/auth/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json({ error: "Could not request reset" }, { status: 500 });
  }
}