import { supabase } from "@/lib/supabase";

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
  body: string;
  created: string;
  likeCount: number;
  repostCount: number;
  commentCount: number;
  liked: boolean;
  reposted: boolean;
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
  img: string;
  body: string;
  created_at: string;
  author: Profile;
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

export async function fetchPosts(uid: string | null): Promise<PostView[]> {
  const db = need();
  const { data, error } = await db
    .from("posts")
    .select(
      "id, topic, img, body, created_at, author:profiles!posts_author_fkey(id,name,username,from_color,to_color,interests), likes(user_id), reposts(user_id), comments(id)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  const rows = (data ?? []) as unknown as PostRow[];
  return rows.map((row) => {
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
}

export async function createPost(input: {
  author: string;
  body: string;
  topic: string;
  img: string;
}) {
  const db = need();
  const { error } = await db.from("posts").insert({
    author: input.author,
    body: input.body,
    topic: input.topic,
    img: input.img,
  });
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