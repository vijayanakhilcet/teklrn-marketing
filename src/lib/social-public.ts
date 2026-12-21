import { supabase } from "@/lib/supabase";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com"
).replace(/\/+$/, "");

export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL).toString();
}

export type PublicProfile = {
  id: string;
  name: string;
  username: string | null;
  from_color: string;
  to_color: string;
  interests: string[];
  verified?: boolean;
  theme?: string;
  pro_until?: string | null;
};

export type PublicPost = {
  id: string;
  author_id: string | null;
  author_name: string | null;
  author_username: string | null;
  author_from_color: string | null;
  author_to_color: string | null;
  author_logo: string | null;
  author_verified: boolean | null;
  topic: string;
  body: string;
  img_url: string | null;
  video_url: string | null;
  created_at: string;
  like_count: number | null;
  repost_count: number | null;
  comment_count: number | null;
  is_paid: boolean | null;
  price_cents: number | null;
  outlet: string | null;
  source_link: string | null;
};

const POST_COLUMNS_BASE =
  "id, author_id, author_name, author_username, author_from_color, author_to_color, author_logo, author_verified, topic, body, img_url, video_url, created_at, like_count, repost_count, comment_count, outlet, source_link";
const POST_COLUMNS = `${POST_COLUMNS_BASE}, is_paid, price_cents`;

const PROFILE_COLUMNS_BASE =
  "id, name, username, from_color, to_color, interests";
const PROFILE_COLUMNS = `${PROFILE_COLUMNS_BASE}, verified, theme, pro_until`;

type SupaResult = {
  data: unknown;
  error: { code?: string; message?: string } | null;
};

function need() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function missingColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /does not exist/i.test(error.message ?? "")
  );
}

async function runPosts(
  build: (columns: string) => Promise<SupaResult>,
): Promise<PublicPost[]> {
  const full = await build(POST_COLUMNS);
  if (!full.error) return (full.data ?? []) as PublicPost[];
  if (missingColumn(full.error)) {
    const base = await build(POST_COLUMNS_BASE);
    if (!base.error) return (base.data ?? []) as PublicPost[];
  }
  console.error("posts query failed:", full.error);
  return [];
}

async function runProfiles(
  build: (columns: string) => Promise<SupaResult>,
): Promise<PublicProfile[]> {
  const full = await build(PROFILE_COLUMNS);
  if (!full.error) return (full.data ?? []) as PublicProfile[];
  if (missingColumn(full.error)) {
    const base = await build(PROFILE_COLUMNS_BASE);
    if (!base.error) return (base.data ?? []) as PublicProfile[];
  }
  console.error("profiles query failed:", full.error);
  return [];
}

export function isProProfile(profile: PublicProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.verified) return true;
  if (profile.pro_until) return new Date(profile.pro_until).getTime() > Date.now();
  return false;
}

export async function fetchPostById(id: string): Promise<PublicPost | null> {
  try {
    const full = await need()
      .from("posts")
      .select(POST_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (!full.error) return (full.data as PublicPost | null) ?? null;

    if (missingColumn(full.error)) {
      const base = await need()
        .from("posts")
        .select(POST_COLUMNS_BASE)
        .eq("id", id)
        .maybeSingle();
      if (!base.error) return (base.data as PublicPost | null) ?? null;
    }
    console.error("fetchPostById error:", full.error);
    return null;
  } catch (err) {
    console.error("fetchPostById failed:", err);
    return null;
  }
}

export async function fetchProfileByUsername(
  username: string,
): Promise<PublicProfile | null> {
  try {
    const full = await need()
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("username", username)
      .maybeSingle();
    if (!full.error) return (full.data as PublicProfile | null) ?? null;

    if (missingColumn(full.error)) {
      const base = await need()
        .from("profiles")
        .select(PROFILE_COLUMNS_BASE)
        .eq("username", username)
        .maybeSingle();
      if (!base.error) return (base.data as PublicProfile | null) ?? null;
    }
    console.error("fetchProfileByUsername error:", full.error);
    return null;
  } catch (err) {
    console.error("fetchProfileByUsername failed:", err);
    return null;
  }
}

export async function fetchPostsByAuthor(
  authorId: string,
  limit = 50,
): Promise<PublicPost[]> {
  try {
    const db = need();
    const byId = await runPosts(async (columns) =>
      await db
        .from("posts")
        .select(columns)
        .eq("author_id", authorId)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    if (byId.length > 0) return byId;

    // Fallback for legacy rows linked through the uuid `author` column.
    const byLegacy = await runPosts(async (columns) =>
      await db
        .from("posts")
        .select(columns)
        .eq("author", authorId)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    return byLegacy;
  } catch (err) {
    console.error("fetchPostsByAuthor failed:", err);
    return [];
  }
}

export async function fetchRecentPosts(limit = 50): Promise<PublicPost[]> {
  try {
    return await runPosts(async (columns) =>
      await need()
        .from("posts")
        .select(columns)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
  } catch (err) {
    console.error("fetchRecentPosts failed:", err);
    return [];
  }
}

export async function fetchRecentProfiles(limit = 50): Promise<PublicProfile[]> {
  try {
    return await runProfiles(async (columns) =>
      await need()
        .from("profiles")
        .select(columns)
        .not("username", "is", null)
        .order("name", { ascending: true })
        .limit(limit),
    );
  } catch (err) {
    console.error("fetchRecentProfiles failed:", err);
    return [];
  }
}

export type PublicComment = {
  id: string;
  body: string;
  created: string;
  author: PublicProfile;
};

export async function fetchCommentsById(postId: string): Promise<PublicComment[]> {
  try {
    const { data, error } = await need()
      .from("comments")
      .select(
        "id, body, created_at, author:profiles!comments_author_fkey(id,name,username,from_color,to_color,interests)",
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error) {
      console.error("fetchCommentsById error:", error.message);
      return [];
    }

    type CommentRow = {
      id: string;
      body: string;
      created_at: string;
      author: PublicProfile | PublicProfile[] | null;
    };

    const fallback: PublicProfile = {
      id: "unknown",
      name: "Anonymous",
      username: null,
      from_color: "#3b82f6",
      to_color: "#9b72f2",
      interests: [],
    };

    return (data ?? []).map((row: CommentRow) => ({
      id: row.id,
      body: row.body,
      created: row.created_at,
      author: Array.isArray(row.author)
        ? row.author[0] ?? fallback
        : (row.author ?? fallback),
    }));
  } catch (err) {
    console.error("fetchCommentsById failed:", err);
    return [];
  }
}