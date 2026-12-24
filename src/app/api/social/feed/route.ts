import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// Must stay dynamic: a static prerender freezes DB posts at build time,
// so newly generated posts never reach the feed until the next deploy.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!supabase) {
      return NextResponse.json({ posts: [] });
    }

    const { data, error } = await supabase
      .from("posts")
      .select("*, img_url, profiles:author(id, name, username, from_color, to_color, interests)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Supabase error:", error);
      return NextResponse.json({ posts: [] });
    }

    const posts = (data || []).map((p) => {
      const profile = p.profiles;
      const hasDenormalized = Boolean(p.author_name);

      const authorId = hasDenormalized ? p.author_id : (profile?.id ?? p.author);
      const authorName = hasDenormalized ? p.author_name : (profile?.name ?? "");
      const authorUsername = hasDenormalized ? p.author_username : (profile?.username ?? "");
      const authorFrom = hasDenormalized ? p.author_from_color : (profile?.from_color ?? "#3b82f6");
      const authorTo = hasDenormalized ? p.author_to_color : (profile?.to_color ?? "#9b72f2");
      const authorLogo = hasDenormalized ? p.author_logo : null;
      const authorVerified = hasDenormalized ? p.author_verified : false;
      const authorInterests = profile?.interests ?? [];

      return {
        id: p.id,
        author: {
          id: authorId,
          name: authorName,
          username: authorUsername,
          from_color: authorFrom,
          to_color: authorTo,
          interests: authorInterests,
          logo: authorLogo,
          verified: authorVerified,
        },
        topic: p.topic,
        img: p.img_url ?? p.img ?? "",
        media: (p.img_url ?? p.img) ? [p.img_url ?? p.img] : [],
        video: p.video_url || undefined,
        body: p.body,
        created: p.created_at,
        likeCount: p.like_count ?? 0,
        repostCount: p.repost_count ?? 0,
        commentCount: p.comment_count ?? 0,
        liked: false,
        reposted: false,
        _meta: {
          outlet: p.outlet,
          videoEmbed: p.video_url,
          sourceLink: p.source_link,
        },
      };
    });

    return NextResponse.json({ posts });
  } catch (err) {
    console.error("Feed posts error:", err);
    return NextResponse.json({ posts: [] });
  }
}