import { NextResponse } from "next/server";
import { fetchCommentsById, fetchPostById } from "@/lib/social-public";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const post = await fetchPostById(params.id);
  if (!post) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const client = supabaseRequest();
  const user = await getRequestUser(client);
  let liked = false;
  let unlocked = !post.is_paid;

  if (user && client) {
    const { data } = await client
      .from("likes")
      .select("post_id")
      .eq("post_id", post.id)
      .eq("user_id", user.id)
      .maybeSingle();
    liked = Boolean(data);

    if (post.is_paid && post.author_id !== user.id) {
      const { data: unlock } = await client
        .from("post_unlocks")
        .select("post_id")
        .eq("post_id", post.id)
        .eq("user_id", user.id)
        .maybeSingle();
      unlocked = Boolean(unlock);
    }
  }

  const comments = await fetchCommentsById(post.id);
  return NextResponse.json({ post: { ...post, liked, unlocked }, comments });
}