import { supabase, supabaseServer } from "@/lib/supabase";

export type Profile = {
  id: string;
  name: string;
  username: string | null;
  from_color: string;
  to_color: string;
  interests: string[];
  logo?: string;
  verified?: boolean;
};

export type PostView = {
  id: string;
  author: Profile;
  topic: string;
  img: string;
  media: string[];
  body: string;
  created: string;
  likeCount: number;
  repostCount: number;
  commentCount: number;
  liked: boolean;
  reposted: boolean;
  video?: string;
  _meta?: { outlet: string; sourceLink: string; quality?: number };
};

export type CommentView = {
  id: string;
  author: Profile;
  body: string;
  created: string;
};

type PostRow = {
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
  author: Profile | null;
  likes: { user_id: string }[];
  reposts: { user_id: string }[];
  comments: { id: string }[];
};

type CommentRow = {
  id: string;
  body: string;
  created_at: string;
  author: Profile;
};

function need() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function needWrite() {
  const client = supabaseServer();
  if (!client) throw new Error("Supabase is not configured.");
  return client;
}

export async function fetchPosts(uid: string | null): Promise<PostView[]> {
  const db = need();
  // Live `posts` schema: video lives in `video_url`, image in `img_url`,
  // and author display fields are denormalized (author_* columns) with an
  // optional profiles join for real users.
  const { data, error } = await db
    .from("posts")
    .select(
      "id, topic, img, img_url, video_url, body, created_at, author_id, author_name, author_username, author_from_color, author_to_color, author_logo, author_verified, like_count, repost_count, comment_count, author:profiles!posts_author_fkey(id,name,username,from_color,to_color,interests), likes(user_id), reposts(user_id), comments(id)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  const rows = (data ?? []) as unknown as PostRow[];
  return rows.map((row) => {
    const likes = row.likes ?? [];
    const reposts = row.reposts ?? [];
    const comments = row.comments ?? [];
    const img = row.img_url ?? row.img ?? "";
    const profile = row.author;
    const author: Profile = row.author_name
      ? {
          id: row.author_id ?? profile?.id ?? "unknown",
          name: row.author_name,
          username: row.author_username ?? profile?.username ?? null,
          from_color: row.author_from_color ?? profile?.from_color ?? "#3b82f6",
          to_color: row.author_to_color ?? profile?.to_color ?? "#9b72f2",
          interests: profile?.interests ?? [],
          logo: row.author_logo ?? profile?.logo,
          verified: row.author_verified ?? profile?.verified ?? false,
        }
      : profile ?? {
          id: row.author_id ?? "unknown",
          name: "Unknown",
          username: row.author_username,
          from_color: "#3b82f6",
          to_color: "#9b72f2",
          interests: [],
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
}

export async function createPost(input: {
  author: string;
  authorName?: string;
  authorUsername?: string;
  authorFromColor?: string;
  authorToColor?: string;
  authorLogo?: string;
  authorVerified?: boolean;
  body: string;
  topic: string;
  img: string;
  video?: string;
  media?: string[];
  outlet?: string;
  sourceLink?: string;
}): Promise<{ id: string }> {
  const db = needWrite();
  const { data, error } = await db
    .from("posts")
    .insert({
      author_id: input.author,
      author_name: input.authorName ?? input.author,
      author_username: input.authorUsername ?? input.author,
      author_from_color: input.authorFromColor ?? "#3b82f6",
      author_to_color: input.authorToColor ?? "#9b72f2",
      author_logo: input.authorLogo ?? null,
      author_verified: input.authorVerified ?? false,
      body: input.body,
      topic: input.topic,
      img_url: input.img || input.media?.[0] || "",
      video_url: input.video || null,
      outlet: input.outlet ?? "Social",
      source_link: input.sourceLink ?? "",
    })
    .select("id")
    .single();
  if (error) throw error;
  return data as { id: string };
}

export async function deletePostById(id: string): Promise<void> {
  const db = needWrite();
  const { error } = await db.from("posts").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchComments(postId: string): Promise<CommentView[]> {
  const db = need();
  const { data, error } = await db
    .from("comments")
    .select("id, body, created_at, author:profiles!comments_author_fkey(id,name,username,from_color,to_color,interests)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as unknown as CommentRow[];
  return rows.map((row) => ({
    id: row.id,
    author: row.author,
    body: row.body,
    created: row.created_at,
  }));
}

export async function addComment(postId: string, author: string, body: string) {
  const db = need();
  const { error } = await db.from("comments").insert({ post_id: postId, author, body });
  if (error) throw error;
}

export async function toggleLike(postId: string, uid: string, currentlyLiked: boolean) {
  const db = need();
  if (currentlyLiked) {
    await db.from("likes").delete().eq("post_id", postId).eq("user_id", uid);
  } else {
    await db.from("likes").insert({ post_id: postId, user_id: uid });
  }
}

export async function toggleRepost(postId: string, uid: string, currentlyReposted: boolean) {
  const db = need();
  if (currentlyReposted) {
    await db.from("reposts").delete().eq("post_id", postId).eq("user_id", uid);
  } else {
    await db.from("reposts").insert({ post_id: postId, user_id: uid });
  }
}

export async function toggleFollow(follower: string, following: string, currentlyFollowing: boolean) {
  const db = need();
  if (currentlyFollowing) {
    await db.from("follows").delete().eq("follower", follower).eq("following", following);
  } else {
    await db.from("follows").insert({ follower, following });
  }
}

export async function updateProfile(id: string, patch: Partial<Profile>) {
  const db = need();
  const { error } = await db.from("profiles").update(patch).eq("id", id);
  if (error) throw error;
}