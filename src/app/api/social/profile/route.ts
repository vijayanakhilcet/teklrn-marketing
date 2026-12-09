import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const uid = searchParams.get("uid");

  if (!uid) {
    return NextResponse.json({ profile: null, following: [] });
  }

  try {
    if (!supabase) {
      return NextResponse.json({ profile: null, following: [] });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", uid)
      .single();

    if (profileError && profileError.code !== "PGRST116") {
      console.error("Profile error:", profileError);
    }

    const { data: follows, error: followsError } = await supabase
      .from("follows")
      .select("following")
      .eq("follower", uid);

    if (followsError) {
      console.error("Follows error:", followsError);
    }

    return NextResponse.json({
      profile: profile || null,
      following: (follows || []).map((f) => f.following),
    });
  } catch (err) {
    console.error("Profile fetch error:", err);
    return NextResponse.json({ profile: null, following: [] });
  }
}