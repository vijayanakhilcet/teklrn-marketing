import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const uid = searchParams.get("uid");

  try {
    if (!supabase) {
      return NextResponse.json({ posts: [] });
    }

    // Live `posts` schema: `video_url`/`img_url` + denormalized author_*.
    const { data, error } = await supabase
      .from("posts")
      .select(
        `id, topic, img, img_url, video_url, body, created_at, author_id, author_name, author_username, author_from_color, author_to_color, author_logo, author_verified, like_count, repost_count, comment_count, author:profiles!posts_author_fkey(id,name,username,from_color,to_color,interests), likes(user_id), reposts(user_id), comments(id)`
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
      img: string | null;
      img_url: string | null;
      video_url: string | null;
      body: string;
      created_at: string;
      author_id: string | null;
      author_name: string | null;
      author_username: string | null;
      author_from_color: string | null;
      author_to_color: string | null;
      author_logo: string | null;
      author_verified: boolean | null;
      like_count: number | null;
      repost_count: number | null;
      comment_count: number | null;
      author: { id: string; name: string; username: string | null; from_color: string; to_color: string; interests: string[] } | null;
      likes: { user_id: string }[];
      reposts: { user_id: string }[];
      comments: { id: string }[];
    }>;

    const posts = rows.map((row) => {
      const likes = row.likes ?? [];
      const reposts = row.reposts ?? [];
      const comments = row.comments ?? [];
      const img = row.img_url ?? row.img ?? "";
      const profile = row.author;
      const author = row.author_name
        ? {
            id: row.author_id ?? profile?.id ?? "unknown",
            name: row.author_name,
            username: row.author_username ?? profile?.username ?? null,
            from_color: row.author_from_color ?? profile?.from_color ?? "#3b82f6",
            to_color: row.author_to_color ?? profile?.to_color ?? "#9b72f2",
            interests: profile?.interests ?? [],
            logo: row.author_logo ?? undefined,
            verified: row.author_verified ?? false,
          }
        : profile ?? {
            id: row.author_id ?? "unknown",
            name: "Unknown",
            username: row.author_username,
            from_color: "#3b82f6",
            to_color: "#9b72f2",
            interests: [] as string[],
          };
      return {
        id: row.id,
        author,
        topic: row.topic,
        img,
        media: img ? [img] : [],
        video: row.video_url || undefined,
        body: row.body,
        created: row.created_at,
        likeCount: row.like_count ?? likes.length,
        repostCount: row.repost_count ?? reposts.length,
        commentCount: row.comment_count ?? comments.length,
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
