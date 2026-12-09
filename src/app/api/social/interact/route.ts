import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const body = await req.json();
    const { postId, userId, action } = body;

    if (!postId || !userId || !action) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (action === "like") {
      const { data: existing } = await supabase
        .from("likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", userId)
        .single();

      if (existing) {
        await supabase.from("likes").delete().eq("id", existing.id);
      } else {
        await supabase.from("likes").insert({ post_id: postId, user_id: userId });
      }
    } else if (action === "repost") {
      const { data: existing } = await supabase
        .from("reposts")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", userId)
        .single();

      if (existing) {
        await supabase.from("reposts").delete().eq("id", existing.id);
      } else {
        await supabase.from("reposts").insert({ post_id: postId, user_id: userId });
      }
    } else if (action === "comment") {
      const { content } = body;
      if (!content) {
        return NextResponse.json({ error: "Comment content required" }, { status: 400 });
      }
      await supabase.from("comments").insert({ post_id: postId, user_id: userId, body: content });
    } else if (action === "follow") {
      const { targetId } = body;
      if (!targetId) {
        return NextResponse.json({ error: "Target user ID required" }, { status: 400 });
      }
      const { data: existing } = await supabase
        .from("follows")
        .select("id")
        .eq("follower", userId)
        .eq("following", targetId)
        .single();

      if (existing) {
        await supabase.from("follows").delete().eq("id", existing.id);
      } else {
        await supabase.from("follows").insert({ follower: userId, following: targetId });
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Interaction error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}