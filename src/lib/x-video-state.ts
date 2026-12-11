// X video state tracking for teklrn.com/social
// Supabase-backed record management for x_video_downloads and x_video_posts

import { supabase, supabaseServer } from "@/lib/supabase";

export type DownloadRecord = {
  id: string;
  source_url: string;
  source_post_id: string | null;
  author: string | null;
  caption: string | null;
  resolution: string | null;
  bitrate: number | null;
  file_path: string | null;
  file_size: number | null;
  video_url: string | null;
  status: string;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type PostRecord = {
  id: string;
  x_post_id: string | null;
  download_id: string | null;
  social_post_id: string | null;
  caption: string;
  media_id: string | null;
  status: string;
  error: string | null;
  created_at: string;
  updated_at: string;
};

function need() {
  const client = supabaseServer() ?? supabase;
  if (!client) throw new Error("Supabase is not configured.");
  return client;
}

export function stateConfigured(): boolean {
  return Boolean(supabaseServer() ?? supabase);
}

export async function createDownload(input: {
  id: string;
  sourceUrl: string;
  sourcePostId?: string;
  author?: string;
  caption?: string;
  resolution?: string;
  bitrate?: number;
  filePath?: string;
  fileSize?: number;
  videoUrl?: string;
  status?: string;
  error?: string;
}): Promise<DownloadRecord> {
  const db = need();
  const { data, error } = await db
    .from("x_video_downloads")
    .insert({
      id: input.id,
      source_url: input.sourceUrl,
      source_post_id: input.sourcePostId ?? null,
      author: input.author ?? null,
      caption: input.caption ?? null,
      resolution: input.resolution ?? null,
      bitrate: input.bitrate ?? null,
      file_path: input.filePath ?? null,
      file_size: input.fileSize ?? null,
      video_url: input.videoUrl ?? null,
      status: input.status ?? "pending",
      error: input.error ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as unknown as DownloadRecord;
}

export async function getDownload(id: string): Promise<DownloadRecord | null> {
  const db = need();
  const { data, error } = await db.from("x_video_downloads").select("*").eq("id", id).maybeSingle();
  if (error) return null;
  return data as unknown as DownloadRecord;
}

export async function getDownloadBySourceUrl(sourceUrl: string): Promise<DownloadRecord | null> {
  const db = need();
  const { data, error } = await db.from("x_video_downloads").select("*").eq("source_url", sourceUrl).maybeSingle();
  if (error) return null;
  return data as unknown as DownloadRecord | null;
}

export async function getDownloadBySourcePostId(sourcePostId: string): Promise<DownloadRecord | null> {
  const db = need();
  const { data, error } = await db.from("x_video_downloads").select("*").eq("source_post_id", sourcePostId).maybeSingle();
  if (error) return null;
  return data as unknown as DownloadRecord | null;
}

export async function updateDownload(id: string, patch: {
  status?: string;
  error?: string | null;
  filePath?: string;
  fileSize?: number;
  videoUrl?: string;
}): Promise<void> {
  const db = need();
  const update: Record<string, unknown> = {};
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.error !== undefined) update.error = patch.error;
  if (patch.filePath !== undefined) update.file_path = patch.filePath;
  if (patch.fileSize !== undefined) update.file_size = patch.fileSize;
  if (patch.videoUrl !== undefined) update.video_url = patch.videoUrl;
  update.updated_at = new Date().toISOString();
  const { error } = await db.from("x_video_downloads").update(update).eq("id", id);
  if (error) throw error;
}

export async function listDownloads(opts?: { status?: string; limit?: number }): Promise<DownloadRecord[]> {
  const db = need();
  let query = db.from("x_video_downloads").select("*");
  if (opts?.status) query = query.eq("status", opts.status);
  if (opts?.limit) query = query.limit(opts.limit);
  query = query.order("created_at", { ascending: false });
  const { data, error } = await query;
  if (error) return [];
  return (data ?? []) as unknown as DownloadRecord[];
}

export async function createPost(input: {
  id: string;
  xPostId?: string;
  downloadId?: string;
  socialPostId?: string;
  caption: string;
  mediaId?: string;
  status?: string;
  error?: string;
}): Promise<PostRecord> {
  const db = need();
  const { data, error } = await db
    .from("x_video_posts")
    .insert({
      id: input.id,
      x_post_id: input.xPostId ?? null,
      download_id: input.downloadId ?? null,
      social_post_id: input.socialPostId ?? null,
      caption: input.caption,
      media_id: input.mediaId ?? null,
      status: input.status ?? "pending",
      error: input.error ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as unknown as PostRecord;
}

export async function getPost(id: string): Promise<PostRecord | null> {
  const db = need();
  const { data, error } = await db.from("x_video_posts").select("*").eq("id", id).maybeSingle();
  if (error) return null;
  return data as unknown as PostRecord;
}

export async function getPostByXPostId(xPostId: string): Promise<PostRecord | null> {
  const db = need();
  const { data, error } = await db.from("x_video_posts").select("*").eq("x_post_id", xPostId).maybeSingle();
  if (error) return null;
  return data as unknown as PostRecord;
}

export async function listPostsByDownloadId(downloadId: string): Promise<PostRecord[]> {
  const db = need();
  const { data, error } = await db
    .from("x_video_posts")
    .select("*")
    .eq("download_id", downloadId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data ?? []) as unknown as PostRecord[];
}

export async function updatePost(id: string, patch: {
  xPostId?: string;
  socialPostId?: string;
  mediaId?: string;
  status?: string;
  error?: string | null;
}): Promise<void> {
  const db = need();
  const update: Record<string, unknown> = {};
  if (patch.xPostId !== undefined) update.x_post_id = patch.xPostId;
  if (patch.socialPostId !== undefined) update.social_post_id = patch.socialPostId;
  if (patch.mediaId !== undefined) update.media_id = patch.mediaId;
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.error !== undefined) update.error = patch.error;
  update.updated_at = new Date().toISOString();
  const { error } = await db.from("x_video_posts").update(update).eq("id", id);
  if (error) throw error;
}

export async function listPosts(opts?: { status?: string; limit?: number }): Promise<PostRecord[]> {
  const db = need();
  let query = db.from("x_video_posts").select("*");
  if (opts?.status) query = query.eq("status", opts.status);
  if (opts?.limit) query = query.limit(opts.limit);
  query = query.order("created_at", { ascending: false });
  const { data, error } = await query;
  if (error) return [];
  return (data ?? []) as unknown as PostRecord[];
}

export async function listUnpostedDownloads(): Promise<DownloadRecord[]> {
  const downloads = await listDownloads({ status: "completed" });
  const posts = await listPosts();
  // Only downloads already published to X (x_post_id set) count as posted.
  // Failed attempts and /social-only mirrors (x_post_id null) stay eligible.
  const postedDownloadIds = new Set(
    posts.filter((p) => p.x_post_id).map((p) => p.download_id).filter(Boolean),
  );
  return downloads.filter((d) => !postedDownloadIds.has(d.id));
}
