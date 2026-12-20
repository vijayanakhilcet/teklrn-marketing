import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase-auth";

export async function GET() {
  try {
    const supabase = createAuthClient();
    if (!supabase) {
      return NextResponse.json({ user: null });
    }

    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ user: null });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        user_metadata: user.user_metadata,
      },
    });
  } catch (err) {
    console.error("Auth check error:", err);
    return NextResponse.json({ user: null });
  }
}
