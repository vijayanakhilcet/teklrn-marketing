// X video scraper for teklrn.com/social.
//
// Pulls the highest-resolution/highest-bitrate MP4 variant of X post videos
// (from target post URLs or a whole account), optionally saves the file
// locally (CLI), and records metadata (source post ID, author, caption,
// resolution, bitrate, file path/size, status) in Supabase
// `x_video_downloads`. Already-scraped posts are skipped (dedupe by
// source_post_id / source_url).
//
// Resolution order per post URL:
//  1. X API v2 `variants` (needs X_VIDEO_BEARER_TOKEN or OAuth1 creds).
//  2. yt-dlp (CLI only, when a download dir / local run is in play).

import { spawnSync } from "child_process";
import { createWriteStream, existsSync, mkdirSync, statSync } from "fs";
import { join } from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import {
  pickBestMp4Variant,
  readClientFromEnv,
  isReadConfigured,
  type TweetLookup,
  type XVideoClient,
} from "./x-video-client";
import * as state from "./x-video-state";

export type ScrapeStatus = "completed" | "failed" | "skipped" | "planned";

export type ScrapeResult = {
  id: string;
  sourceUrl: string;
  sourcePostId: string;
  author: string | null;
  caption: string | null;
  resolution: string | null;
  bitrate: number | null;
  videoUrl: string | null;
  filePath: string | null;
  fileSize: number | null;
  status: ScrapeStatus;
  error: string | null;
  warning: string | null;
  persisted: boolean;
};

export type ScrapeOptions = {
  dryRun?: boolean;
  /** When set (CLI), MP4s are streamed to this directory. */
  downloadDir?: string;
  /** Max tweets to scan per account URL. */
  maxResults?: number;
  ytDlpPath?: string;
};

/**
 * Accounts per feed interest/topic, used by `scrape --interests` to pull
 * recent videos "from wherever possible across interests". Handles mirror
 * the brandPosters in src/app/social/data.ts so scraped posts land in the
 * feed topics users already follow.
 */
export const INTEREST_ACCOUNTS: Record<string, string[]> = {
  AI: ["OpenAI", "DeepMind"],
  Tech: ["techcrunch", "verge"],
  Science: ["sciam"],
  Space: ["NASA", "SpaceX"],
  Finance: ["Reuters", "business"],
  Sports: ["ESPN", "NBA"],
  Gaming: ["PlayStation", "Xbox"],
  Music: ["Spotify", "RollingStone"],
  Climate: ["NOAA", "NatGeo"],
  World: ["BBCWorld", "AP"],
  Social: ["YouTube", "Instagram"],
};

export function interestAccountUrls(): string[] {
  return Object.values(INTEREST_ACCOUNTS).flat().map((h) => `https://x.com/${h}`);
}

export function parseXUrl(url: string): { type: "post"; postId: string; username?: string } | { type: "account"; username: string } | null {
  const post = url.match(/(?:twitter\.com|x\.com)\/(?:([^/\s?#]+)\/)?status\/(\d+)/);
  if (post) return { type: "post", postId: post[2]!, username: post[1] && post[1] !== "i" ? post[1] : undefined };
  const acct = url.match(/(?:twitter\.com|x\.com)\/([A-Za-z0-9_]{1,15})(?:[/?#\s]|$)/);
  if (acct && !["i", "home", "explore", "search"].includes(acct[1]!)) {
    return { type: "account", username: acct[1]! };
  }
  // Bare post ID / bare @handle tolerance for CLI use.
  if (/^\d{5,}$/.test(url)) return { type: "post", postId: url };
  const handle = url.match(/^@?([A-Za-z0-9_]{1,15})$/);
  if (handle) return { type: "account", username: handle[1]! };
  return null;
}

function failed(url: string, error: string, postId = ""): ScrapeResult {
  return {
    id: "", sourceUrl: url, sourcePostId: postId, author: null, caption: null,
    resolution: null, bitrate: null, videoUrl: null, filePath: null, fileSize: null,
    status: "failed", error, warning: null, persisted: false,
  };
}

function resolutionOf(width?: number, height?: number): string | null {
  return width && height ? `${width}x${height}` : null;
}

async function downloadToFile(url: string, dest: string): Promise<number> {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`Failed to download video: HTTP ${res.status}`);
  mkdirSync(join(dest, ".."), { recursive: true });
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(dest));
  return statSync(dest).size;
}

// ---- yt-dlp fallback (local/CLI runs only) ----

let ytDlpChecked: string | null | undefined;
function findYtDlp(explicit?: string): string | null {
  if (ytDlpChecked !== undefined && !explicit) return ytDlpChecked;
  const candidates = [explicit, process.env.YT_DLP_PATH, "yt-dlp", "python -m yt_dlp"].filter(Boolean) as string[];
  for (const c of candidates) {
    const [cmd, ...args] = c.split(/\s+/);
    const r = spawnSync(cmd!, [...args, "--version"], { encoding: "utf8", timeout: 15000 });
    if (r.status === 0) {
      if (!explicit) ytDlpChecked = c;
      return c;
    }
  }
  if (!explicit) ytDlpChecked = null;
  return null;
}

type YtDlpInfo = {
  id: string;
  title?: string;
  description?: string;
  uploader?: string;
  uploader_id?: string;
  formats?: Array<{ ext?: string; url?: string; width?: number; height?: number; tbr?: number; vcodec?: string; protocol?: string; format_id?: string }>;
};

function ytDlpDumpJson(cmd: string, url: string): YtDlpInfo {
  const [bin, ...pre] = cmd.split(/\s+/);
  const r = spawnSync(bin!, [...pre, "--dump-single-json", "--no-playlist", "--no-warnings", url], {
    encoding: "utf8", timeout: 120_000, maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`yt-dlp failed: ${(r.stderr || r.stdout || "").slice(0, 400)}`);
  return JSON.parse(r.stdout) as YtDlpInfo;
}

function ytDlpBestFormat(info: YtDlpInfo) {
  // Video formats only: HLS audio has vcodec "none"; direct MP4 variants
  // omit vcodec but carry width/height — keep those.
  const fmts = (info.formats ?? []).filter(
    (f) => f.url && (f.vcodec ? f.vcodec !== "none" : Boolean(f.width && f.height)),
  );
  // Prefer direct progressive MP4s (playable in browsers / mirrorable to
  // /social) over HLS playlists, then highest resolution, then bitrate.
  const direct = fmts.filter((f) => f.protocol?.startsWith("http") && f.ext === "mp4");
  const mp4s = fmts.filter((f) => f.ext === "mp4");
  const pool = direct.length ? direct : mp4s.length ? mp4s : fmts;
  if (!pool.length) return null;
  const score = (f: (typeof pool)[number]) => (f.height ?? 0) * 1_000_000 + (f.tbr ?? 0);
  return pool.reduce((best, f) => (score(f) > score(best) ? f : best), pool[0]!);
}

/**
 * Credential-free account discovery via the public llms.ink reader pages
 * (https://llms.ink/live/x/<handle>), which list an account's recent posts
 * server-rendered with a media-type head per post ("Video 0:34", "Photo",
 * "LIVE"). Returns status URLs of the video posts, newest first.
 * Used only when no X API client is configured; yt-dlp then downloads each.
 */
async function discoverVideoPosts(username: string, limit: number): Promise<string[]> {
  const url = `https://llms.ink/live/x/${encodeURIComponent(username.toLowerCase())}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`llms.ink discovery for @${username} failed: HTTP ${res.status}`);
  const html = await res.text();
  const heads: Array<{ text: string; index: number; len: number }> = [];
  const headRe = /<p class="xpost-head">([\s\S]*?)<\/p>/g;
  let hm: RegExpExecArray | null;
  while ((hm = headRe.exec(html)) !== null) {
    heads.push({ text: hm[1]!, index: hm.index, len: hm[0].length });
  }
  const urls: string[] = [];
  for (let i = 0; i < heads.length; i++) {
    const head = heads[i]!;
    if (!head.text.trim().startsWith("Video")) continue;
    const start = head.index + head.len;
    const end = heads[i + 1]?.index ?? html.length;
    const link = html.slice(start, end).match(/href="(https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+)"/);
    if (link && !urls.includes(link[1]!)) urls.push(link[1]!);
    if (urls.length >= limit) break;
  }
  return urls;
}

function ytDlpDownload(cmd: string, url: string, downloadDir: string, postId: string, formatId?: string): string {
  const [bin, ...pre] = cmd.split(/\s+/);
  const template = join(downloadDir, `${postId}.%(ext)s`);
  const formatChain = formatId ? [formatId] : ["best[ext=mp4]/best"];
  const r = spawnSync(bin!, [...pre, "-f", formatChain[0]!, "--merge-output-format", "mp4", "--no-playlist", "--no-warnings", "-o", template, url], {
    encoding: "utf8", timeout: 900_000, maxBuffer: 16 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`yt-dlp download failed: ${(r.stderr || r.stdout || "").slice(0, 400)}`);
  for (const ext of ["mp4", "mkv", "webm"]) {
    const p = join(downloadDir, `${postId}.${ext}`);
    if (existsSync(p)) return p;
  }
  throw new Error("yt-dlp reported success but no output file was produced");
}

// ---- core ----

type ResolvedVideo = {
  sourcePostId: string;
  sourceUrl: string;
  author: string | null;
  caption: string | null;
  resolution: string | null;
  bitrate: number | null;
  videoUrl: string | null;
  /** yt-dlp path: file is produced by yt-dlp itself instead of streaming. */
  ytDlp?: { cmd: string; url: string; formatId?: string };
};

async function findExisting(sourcePostId: string, sourceUrl: string): Promise<state.DownloadRecord | null> {
  if (!state.stateConfigured()) return null;
  try {
    return (await state.getDownloadBySourcePostId(sourcePostId)) ?? (await state.getDownloadBySourceUrl(sourceUrl));
  } catch {
    return null;
  }
}

async function processResolved(resolved: ResolvedVideo, opts: ScrapeOptions): Promise<ScrapeResult> {
  const base: ScrapeResult = {
    id: "", sourceUrl: resolved.sourceUrl, sourcePostId: resolved.sourcePostId,
    author: resolved.author, caption: resolved.caption, resolution: resolved.resolution,
    bitrate: resolved.bitrate, videoUrl: resolved.videoUrl, filePath: null, fileSize: null,
    status: "completed", error: null, warning: null, persisted: false,
  };

  if (opts.dryRun) {
    return { ...base, status: "planned" };
  }

  const existing = await findExisting(resolved.sourcePostId, resolved.sourceUrl);
  if (existing) {
    return {
      ...base, id: existing.id, status: "skipped", persisted: true,
      filePath: existing.file_path, fileSize: existing.file_size,
      videoUrl: existing.video_url ?? resolved.videoUrl,
      error: "Already scraped (duplicate) — skipped",
    };
  }

  // Save the MP4 locally when a download dir is configured (CLI runs).
  if (opts.downloadDir) {
    try {
      if (resolved.ytDlp) {
        const filePath = ytDlpDownload(resolved.ytDlp.cmd, resolved.ytDlp.url, opts.downloadDir, resolved.sourcePostId, resolved.ytDlp.formatId);
        base.filePath = filePath;
        base.fileSize = statSync(filePath).size;
      } else if (resolved.videoUrl) {
        const dest = join(opts.downloadDir, `${resolved.sourcePostId}.mp4`);
        if (existsSync(dest) && statSync(dest).size > 0) {
          base.filePath = dest;
          base.fileSize = statSync(dest).size;
        } else {
          base.fileSize = await downloadToFile(resolved.videoUrl, dest);
          base.filePath = dest;
        }
      }
    } catch (err) {
      return { ...base, status: "failed", error: err instanceof Error ? err.message : String(err) };
    }
  }

  // Record metadata in Supabase state storage (best-effort: a missing table
  // or absent config must not lose a downloaded file, so warn instead).
  if (state.stateConfigured()) {
    try {
      const rec = await state.createDownload({
        id: crypto.randomUUID(),
        sourceUrl: resolved.sourceUrl,
        sourcePostId: resolved.sourcePostId,
        author: resolved.author ?? undefined,
        caption: resolved.caption ?? undefined,
        resolution: resolved.resolution ?? undefined,
        bitrate: resolved.bitrate ?? undefined,
        filePath: base.filePath ?? undefined,
        fileSize: base.fileSize ?? undefined,
        videoUrl: resolved.videoUrl ?? undefined,
        status: "completed",
      });
      base.id = rec.id;
      base.persisted = true;
    } catch (err) {
      base.warning = `Downloaded but not recorded in DB: ${err instanceof Error ? err.message : String(err)} (run supabase/migration_add_x_video_tables.sql)`;
    }
  } else {
    base.warning = "Supabase not configured; video saved locally only, not recorded in DB state";
  }

  return base;
}

async function resolveViaApi(client: XVideoClient, tweet: TweetLookup, sourceUrl: string): Promise<ResolvedVideo | null> {
  const media = tweet.media.find((m) => m.type === "video" || m.type === "animated_gif");
  if (!media) return null;
  const best = pickBestMp4Variant(media.variants);
  if (!best) return null;
  return {
    sourcePostId: tweet.id,
    sourceUrl,
    author: tweet.authorUsername,
    caption: tweet.text,
    resolution: resolutionOf(media.width, media.height),
    bitrate: best.bitrate ?? null,
    videoUrl: best.url,
  };
}

async function scrapeOneUrl(client: XVideoClient | null, url: string, opts: ScrapeOptions): Promise<ScrapeResult[]> {
  const parsed = parseXUrl(url);
  if (!parsed) return [failed(url, "Could not parse X post URL, account URL, post ID, or @handle")];

  // ---- single post ----
  if (parsed.type === "post") {
    const sourceUrl = /^https?:/.test(url) ? url : `https://x.com/i/status/${parsed.postId}`;
    if (client) {
      try {
        const tweet = await client.lookupTweet(parsed.postId);
        const resolved = await resolveViaApi(client, tweet, sourceUrl);
        if (!resolved) return [failed(url, "No downloadable MP4 video found in X post", parsed.postId)];
        return [await processResolved(resolved, opts)];
      } catch (err) {
        if (!opts.downloadDir) return [failed(url, err instanceof Error ? err.message : String(err), parsed.postId)];
        // fall through to yt-dlp on API failure in CLI mode
      }
    }
    if (opts.downloadDir) {
      const cmd = findYtDlp(opts.ytDlpPath);
      if (!cmd) {
        if (opts.dryRun) {
          return [await processResolved({
            sourcePostId: parsed.postId, sourceUrl, author: parsed.username ?? null,
            caption: null, resolution: null, bitrate: null, videoUrl: null,
          }, opts)];
        }
        return [failed(url, "X API not configured and yt-dlp not found. Set X_VIDEO_BEARER_TOKEN (or OAuth1 env vars), or install yt-dlp / set YT_DLP_PATH.", parsed.postId)];
      }
      try {
        const info = ytDlpDumpJson(cmd, sourceUrl);
        const fmt = ytDlpBestFormat(info);
        if (!fmt?.url) {
          const skipped = failed(url, "No video in post (photo/text only) — skipped", parsed.postId);
          skipped.status = "skipped";
          skipped.author = info.uploader ?? info.uploader_id ?? null;
          skipped.caption = info.description ?? info.title ?? null;
          return [skipped];
        }
        const resolved: ResolvedVideo = {
          sourcePostId: parsed.postId,
          sourceUrl,
          author: info.uploader ?? info.uploader_id ?? null,
          caption: info.description ?? info.title ?? null,
          resolution: resolutionOf(fmt?.width, fmt?.height),
          bitrate: fmt?.tbr ? Math.round(fmt.tbr * 1000) : null,
          videoUrl: fmt?.url ?? null,
          ytDlp: { cmd, url: sourceUrl, formatId: fmt?.format_id },
        };
        return [await processResolved(resolved, opts)];
      } catch (err) {
        return [failed(url, err instanceof Error ? err.message : String(err), parsed.postId)];
      }
    }
    if (opts.dryRun) {
      return [await processResolved({
        sourcePostId: parsed.postId, sourceUrl, author: parsed.username ?? null,
        caption: null, resolution: null, bitrate: null, videoUrl: null,
      }, opts)];
    }
    return [failed(url, "X API credentials not configured. Set X_VIDEO_BEARER_TOKEN or OAuth 1.0a env vars (X_VIDEO_API_KEY etc.).", parsed.postId)];
  }

  // ---- account ----
  if (!client) {
    if (opts.downloadDir) {
      try {
        const entries = await discoverVideoPosts(parsed.username, opts.maxResults ?? 5);
        const results: ScrapeResult[] = [];
        for (const entryUrl of entries) {
          results.push(...(await scrapeOneUrl(null, entryUrl, opts)));
        }
        if (results.length === 0) {
          results.push(failed(url, `No recent video posts found for @${parsed.username} (llms.ink discovery)`, ""));
          results[0]!.status = opts.dryRun ? "planned" : "skipped";
          if (opts.dryRun) results[0]!.error = null;
        }
        return results;
      } catch (err) {
        if (!opts.dryRun) return [failed(url, err instanceof Error ? err.message : String(err))];
      }
    }
    if (opts.dryRun) {
      const planned = failed(url, "", "");
      planned.status = "planned";
      planned.author = parsed.username;
      planned.error = null;
      return [planned];
    }
    return [failed(url, "Scraping a whole account needs the X API. Set X_VIDEO_BEARER_TOKEN or OAuth 1.0a env vars.")];
  }
  let userId: string;
  let username: string;
  try {
    const user = await client.lookupUserByUsername(parsed.username);
    userId = user.id;
    username = user.username;
  } catch (err) {
    return [failed(url, `Failed to look up @${parsed.username}: ${err instanceof Error ? err.message : String(err)}`)];
  }

  const { tweets } = await client.lookupUserTweets(userId, { maxResults: opts.maxResults ?? 10 });
  const results: ScrapeResult[] = [];
  for (const tweet of tweets) {
    const tweetUrl = `https://x.com/${username}/status/${tweet.id}`;
    const resolved = await resolveViaApi(client, tweet, tweetUrl);
    if (!resolved) continue; // text/photo posts in the account scan are ignored
    results.push(await processResolved(resolved, opts));
  }
  if (results.length === 0) {
    results.push(failed(url, `No videos found in @${username}'s recent posts`, ""));
    results[0]!.status = opts.dryRun ? "planned" : "skipped";
    if (opts.dryRun) results[0]!.error = null;
  }
  return results;
}

export async function scrapeXVideos(urls: string[], opts: ScrapeOptions = {}): Promise<ScrapeResult[]> {
  const client = isReadConfigured() ? readClientFromEnv() : null;
  const results: ScrapeResult[] = [];
  for (const url of urls) {
    try {
      results.push(...(await scrapeOneUrl(client, url, opts)));
    } catch (err) {
      results.push(failed(url, err instanceof Error ? err.message : String(err)));
    }
  }
  return results;
}

export { isReadConfigured };
