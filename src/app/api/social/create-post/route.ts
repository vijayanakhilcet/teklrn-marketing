import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { notifySearchEngines } from "@/lib/indexnow";
import { postImageUrl } from "@/app/social/images";

export async function POST(req: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const body = await req.json();
    const { author, body: postBody, topic, img } = body;

    if (!author || !postBody) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const resolvedImg = img || (await postImageUrl(topic || "World", postBody));
    const { data, error } = await supabase
      .from("posts")
      .insert({
        author_id: author,
        author_name: "User",
        author_username: "user",
        author_from_color: "#3b82f6",
        author_to_color: "#9b72f2",
        author_verified: false,
        body: postBody,
        topic: topic || "World",
        img_url: resolvedImg,
        video_url: "",
        outlet: "User",
        source_link: "",
        like_count: 0,
        repost_count: 0,
        comment_count: 0,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const base = process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com";
    void notifySearchEngines([
      `${base}/social/post/${data.id}`,
      `${base}/social`,
    ]).catch(() => {});

    return NextResponse.json({ success: true, post: data });
  } catch (err) {
    console.error("Create post error:", err);
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 });
  }
}