// Shared X-video workflows: post unposted downloads to X, delete X posts.
//
// Used by both the Next API routes (src/app/api/social/x-video/*) and the
// local CLI (scripts/x-video.ts) so behaviour — chunked upload with
// processing wait, state recording, dry-run, confirm-delete, local file
// cleanup — is identical everywhere. Writes require OAuth1 user-context
// credentials; the bearer token is read-only.

import { existsSync, readFileSync, rmSync } from "fs";
import { resolve, sep } from "path";
import { truncateCaption, writeClientFromEnv } from "./x-video-client";
import * as state from "./x-video-state";
import { createPost as createSocialPost, deletePostById } from "./social-store";

const MAX_VIDEO_BYTES = 512 * 1024 * 1024; // X tweet video ceiling

export class XWorkflowConfigError extends Error {}

function errMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  const m = (err as { message?: unknown } | null)?.message;
  return typeof m === "string" ? m : String(err);
}

function requireWriteClient() {
  const client = writeClientFromEnv();
  if (!client) {
    throw new XWorkflowConfigError(
      "X write credentials not configured. Posting/deleting requires OAuth 1.0a user context: " +
        "X_VIDEO_API_KEY, X_VIDEO_API_SECRET, X_VIDEO_ACCESS_TOKEN, X_VIDEO_ACCESS_TOKEN_SECRET. " +
        "(X_VIDEO_BEARER_TOKEN alone is read-only.)",
    );
  }
  return client;
}

// ---- Create posts from unposted downloads ----

export type PostResult = {
  downloadId: string;
  sourcePostId: string | null;
  author: string | null;
  caption: string | null;
  xPostId?: string;
  socialPostId?: string;
  mediaId?: string;
  status: "posted" | "mirrored" | "failed" | "planned" | "skipped";
  error?: string;
  warning?: string;
};

async function loadVideoBytes(download: state.DownloadRecord): Promise<Uint8Array> {
  if (download.file_path && existsSync(download.file_path)) {
    const buf = readFileSync(download.file_path);
    if (buf.byteLength > MAX_VIDEO_BYTES) throw new Error(`Local video exceeds X limit (512MB): ${download.file_path}`);
    return buf;
  }
  if (download.video_url) {
    const res = await fetch(download.video_url, { redirect: "follow" });
    if (!res.ok) throw new Error(`Failed to download source video: HTTP ${res.status}`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_VIDEO_BYTES) throw new Error(`Source video exceeds X limit (512MB): ${len} bytes`);
    return new Uint8Array(await res.arrayBuffer());
  }
  throw new Error("Download has neither a local file (file_path) nor a video_url to upload");
}

/** Mirror a downloaded video onto teklrn.com/social as its own post. */
export async function createSocialMirror(
  download: state.DownloadRecord,
  caption: string,
): Promise<string> {
  const handle = download.author ?? "x-video";
  const created = await createSocialPost({
    author: handle,
    authorName: handle,
    authorUsername: handle,
    body: caption,
    topic: "Social",
    img: "",
    video: download.video_url ?? undefined,
    outlet: "X",
    sourceLink: download.source_post_id ? `https://x.com/i/status/${download.source_post_id}` : "",
  });
  return created.id;
}

export async function postUnpostedDownloads(opts: {
  dryRun?: boolean;
  /** Mirror to /social only; do not publish to X (download stays unposted). */
  mirrorOnly?: boolean;
  limit?: number;
  downloadDir?: string;
}): Promise<{ dryRun: boolean; mirrorOnly: boolean; total: number; posted: number; results: PostResult[] }> {
  const unposted = (await state.listUnpostedDownloads()).slice(0, opts.limit ?? 10);

  if (opts.dryRun) {
    return {
      dryRun: true,
      mirrorOnly: Boolean(opts.mirrorOnly),
      total: unposted.length,
      posted: 0,
      results: unposted.map((d) => ({
        downloadId: d.id,
        sourcePostId: d.source_post_id,
        author: d.author,
        caption: d.caption,
        status: "planned" as const,
      })),
    };
  }

  if (opts.mirrorOnly) {
    const results: PostResult[] = [];
    let posted = 0;
    for (const download of unposted) {
      const caption = truncateCaption(
        download.caption?.trim() || `Shared video${download.author ? ` from @${download.author}` : ""}`,
      );
      try {
        if (!download.video_url) {
          throw new Error("Download has no public video_url to mirror onto /social (local file only)");
        }
        const existing = await state.listPostsByDownloadId(download.id).catch(() => []);
        const already = existing.find((p) => p.social_post_id);
        if (already) {
          results.push({
            downloadId: download.id, sourcePostId: download.source_post_id, author: download.author,
            caption, socialPostId: already.social_post_id ?? undefined,
            status: "skipped", warning: "Already mirrored to /social",
          });
          continue;
        }
        const socialPostId = await createSocialMirror(download, caption);
        await state.createPost({
          id: crypto.randomUUID(),
          downloadId: download.id,
          socialPostId,
          caption,
          status: "mirrored",
        }).catch(() => {});
        posted++;
        results.push({
          downloadId: download.id, sourcePostId: download.source_post_id, author: download.author,
          caption, socialPostId, status: "mirrored",
        });
      } catch (err) {
        results.push({
          downloadId: download.id, sourcePostId: download.source_post_id, author: download.author,
          caption, status: "failed", error: errMessage(err),
        });
      }
    }
    return { dryRun: false, mirrorOnly: true, total: unposted.length, posted, results };
  }

  const client = requireWriteClient();
  const results: PostResult[] = [];
  let posted = 0;

  for (const download of unposted) {
    const caption = truncateCaption(
      download.caption?.trim() || `Shared video${download.author ? ` from @${download.author}` : ""}`,
    );
    try {
      // Chunked upload (INIT -> APPEND -> FINALIZE) and wait for X to finish
      // transcoding before attaching the media to a post.
      const bytes = await loadVideoBytes(download);
      const mediaId = await client.uploadVideoChunks(bytes);
      const xPostId = await client.createPost(caption, mediaId);

      const statePostId = crypto.randomUUID();
      await state.createPost({
        id: statePostId,
        xPostId,
        downloadId: download.id,
        caption,
        mediaId,
        status: "completed",
      });
      await state.updateDownload(download.id, { status: "posted" });

      // Mirror onto teklrn.com/social so the (related) video shows with the
      // post there too. Needs a public video_url; local-only files are
      // posted to X only.
      let socialPostId: string | undefined;
      let warning: string | undefined;
      if (download.video_url) {
        try {
          socialPostId = await createSocialMirror(download, caption);
          await state.updatePost(statePostId, { socialPostId }).catch(() => {});
        } catch (err) {
          warning = `Posted to X but not mirrored to teklrn.com/social: ${errMessage(err)}`;
        }
      } else {
        warning = "Posted to X only: no public video_url to mirror onto teklrn.com/social";
      }

      posted++;
      results.push({
        downloadId: download.id, sourcePostId: download.source_post_id, author: download.author,
        caption, xPostId, socialPostId, mediaId, status: "posted", warning,
      });
    } catch (err) {
      const message = errMessage(err);
      try {
        await state.createPost({
          id: crypto.randomUUID(), downloadId: download.id, caption,
          status: "failed", error: message,
        });
      } catch { /* best-effort failure record */ }
      results.push({
        downloadId: download.id, sourcePostId: download.source_post_id, author: download.author,
        caption, status: "failed", error: message,
      });
    }
  }

  return { dryRun: false, mirrorOnly: false, total: unposted.length, posted, results };
}

// ---- Delete posts ----

export type DeleteResult = {
  inputId: string;
  statePostId?: string;
  xPostId?: string | null;
  downloadId?: string | null;
  socialPostId?: string | null;
  filePath?: string | null;
  deleted: boolean;
  fileRemoved: boolean;
  error?: string;
};

export function removeLocalFile(filePath: string | null | undefined, downloadDir?: string): boolean {
  if (!filePath) return false;
  const allowedRoot = resolve(downloadDir ?? resolve(process.cwd(), "data"));
  const target = resolve(filePath);
  if (target !== allowedRoot && !target.startsWith(allowedRoot + sep)) return false;
  if (!existsSync(target)) return false;
  rmSync(target, { force: true });
  return true;
}

export async function deletePosts(
  ids: string[],
  opts: { dryRun?: boolean; confirmDelete?: boolean; downloadDir?: string },
): Promise<{ dryRun: boolean; total: number; deleted: number; results: DeleteResult[] }> {
  if (!opts.dryRun && !opts.confirmDelete) {
    throw new XWorkflowConfigError(
      "Refusing to delete live X posts without explicit confirmation. Pass --confirm-delete (CLI) / confirmDelete:true (API). Use --dry-run to preview.",
    );
  }

  const client = opts.dryRun ? null : requireWriteClient();
  const results: DeleteResult[] = [];

  for (const inputId of ids) {
    // Resolve: local state post id -> tracked post; X post id -> tracked by
    // x_post_id; otherwise treat the input itself as the X post id.
    let tracked: state.PostRecord | null = null;
    if (state.stateConfigured()) {
      try {
        tracked = (await state.getPost(inputId)) ?? (await state.getPostByXPostId(inputId));
      } catch { tracked = null; }
    }
    const xPostId = tracked?.x_post_id ?? inputId;
    const download = tracked?.download_id && state.stateConfigured()
      ? await state.getDownload(tracked.download_id).catch(() => null)
      : null;

    const result: DeleteResult = {
      inputId,
      statePostId: tracked?.id,
      xPostId,
      downloadId: tracked?.download_id ?? null,
      socialPostId: tracked?.social_post_id ?? null,
      filePath: download?.file_path ?? null,
      deleted: false,
      fileRemoved: false,
    };

    if (opts.dryRun) {
      results.push(result);
      continue;
    }

    try {
      try {
        await client!.deletePost(xPostId);
      } catch (err) {
        // Idempotent: already gone on X counts as deleted.
        if (!String(err instanceof Error ? err.message : err).includes("404")) throw err;
      }
      result.deleted = true;

      if (tracked && state.stateConfigured()) {
        await state.updatePost(tracked.id, { status: "deleted" }).catch(() => {});
      }
      if (download && state.stateConfigured()) {
        await state.updateDownload(download.id, { status: "deleted" }).catch(() => {});
      }
      // Remove the mirrored teklrn.com/social post, if any.
      if (tracked?.social_post_id) {
        await deletePostById(tracked.social_post_id).catch(() => {});
      }
      // Finally, clean up the local video file.
      result.fileRemoved = removeLocalFile(download?.file_path, opts.downloadDir);
    } catch (err) {
      result.error = errMessage(err);
    }
    results.push(result);
  }

  return {
    dryRun: Boolean(opts.dryRun),
    total: ids.length,
    deleted: results.filter((r) => r.deleted).length,
    results,
  };
}
