import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase-auth";

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/social";

  if (!code) {
    return NextResponse.redirect(`${origin}/social?authError=missing_code`);
  }

  const supabase = createAuthClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/social?authError=config`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/social?authError=${encodeURIComponent(error.message)}`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
