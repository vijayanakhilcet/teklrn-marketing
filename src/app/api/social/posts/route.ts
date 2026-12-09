import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const uid = searchParams.get("uid");

  try {
    if (!supabase) {
      return NextResponse.json({ posts: [] });
    }

    const { data, error } = await supabase
      .from("posts")
      .select(
        `id, topic, img, body, created_at, author:profiles!posts_author_fkey(id,name,username,from_color,to_color,interests), likes(user_id), reposts(user_id), comments(id)`
      )
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Supabase error:", error);
      return NextResponse.json({ posts: [] });
    }

    const rows = (data ?? []) as unknown as Array<{
      id: string;
      topic: string;
      img: string;
      body: string;
      created_at: string;
      author: { id: string; name: string; username: string | null; from_color: string; to_color: string; interests: string[] };
      likes: { user_id: string }[];
      reposts: { user_id: string }[];
      comments: { id: string }[];
    }>;

    const posts = rows.map((row) => {
      const likes = row.likes ?? [];
      const reposts = row.reposts ?? [];
      const comments = row.comments ?? [];
      return {
        id: row.id,
        author: row.author,
        topic: row.topic,
        img: row.img,
        body: row.body,
        created: row.created_at,
        likeCount: likes.length,
        repostCount: reposts.length,
        commentCount: comments.length,
        liked: uid ? likes.some((l) => l.user_id === uid) : false,
        reposted: uid ? reposts.some((r) => r.user_id === uid) : false,
      };
    });

    return NextResponse.json({ posts });
  } catch (err) {
    console.error("Feed posts error:", err);
    return NextResponse.json({ posts: [] });
  }
}