import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase-auth";

export async function POST(req: Request) {
  try {
    const supabase = createAuthClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const body = await req.json();
    const { provider } = body;

    if (!provider || !["github", "google"].includes(provider)) {
      return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
    }

    const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com"}/api/social/auth/callback`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: provider as "github" | "google",
      options: { redirectTo },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ url: data.url });
  } catch (err) {
    console.error("OAuth error:", err);
    return NextResponse.json({ error: "OAuth failed" }, { status: 500 });
  }
}
