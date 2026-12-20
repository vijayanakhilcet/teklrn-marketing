import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase-auth";

export async function POST(req: Request) {
  try {
    const supabase = createAuthClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const body = await req.json();
    const { email, password, name, mode } = body;

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    if (mode === "up") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name: name || email.split("@")[0] },
          emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com"}/social`,
        },
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      // Session cookies are written by the cookie-based client.
      return NextResponse.json({ user: data.user, session: data.session });
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      // The cookie-based client persists the session onto the response cookies.
      return NextResponse.json({ user: data.user, session: data.session });
    }
  } catch (err) {
    console.error("Auth error:", err);
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}
