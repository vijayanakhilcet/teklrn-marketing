// X (Twitter) API client for the teklrn.com/social x-video workflows.
//
// Auth split (important):
// - Bearer token = app-only, READ-ONLY. Good for scraping lookups.
// - OAuth 1.0a user context = required for writes: chunked media upload,
//   creating posts and deleting posts. Write methods throw early when the
//   client was built with bearer auth instead of failing with a cryptic 403.
//
// Endpoints:
// - Reads/writes: https://api.twitter.com/2/...
// - Media upload: https://upload.twitter.com/2/media/upload (chunked
//   INIT -> APPEND* -> FINALIZE -> STATUS polling until succeeded)

import { createHmac, randomBytes } from "crypto";

const API_BASE = "https://api.twitter.com/2";
const UPLOAD_BASE = "https://upload.twitter.com/2/media/upload";

type AuthMode = "oauth1" | "bearer";

export type XVideoClientConfig = {
  authMode: AuthMode;
  apiKey?: string;
  apiSecret?: string;
  accessToken?: string;
  accessTokenSecret?: string;
  bearerToken?: string;
};

export type MediaVariant = {
  bitrate?: number;
  content_type: string;
  url: string;
};

export type TweetMedia = {
  mediaKey: string;
  type: string;
  width?: number;
  height?: number;
  durationMs?: number;
  previewImageUrl?: string;
  variants: MediaVariant[];
};

export type TweetLookup = {
  id: string;
  text: string;
  createdAt: string;
  authorId: string | null;
  authorUsername: string | null;
  media: TweetMedia[];
};

/** Pick the highest-bitrate MP4 variant (the downloadable video file URL). */
export function pickBestMp4Variant(variants: MediaVariant[]): MediaVariant | null {
  const mp4s = variants.filter((v) => v.content_type === "video/mp4" && v.url);
  if (mp4s.length === 0) return null;
  return mp4s.reduce((best, v) => ((v.bitrate ?? 0) > (best.bitrate ?? 0) ? v : best), mp4s[0]!);
}

/** X free-form posts cap at 280 characters; truncate on a word boundary. */
export function truncateCaption(text: string, max = 280): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function encode(s: string): string {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`);
}

function nonce(): string {
  return randomBytes(16).toString("hex");
}

function oauth1Header(
  method: string,
  urlWithoutQuery: string,
  signedParams: Record<string, string>,
  cfg: XVideoClientConfig,
): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: cfg.apiKey!,
    oauth_nonce: nonce(),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: cfg.accessToken!,
    oauth_version: "1.0",
  };
  const all = { ...signedParams, ...oauthParams };
  const paramStr = Object.entries(all)
    .map(([k, v]) => `${encode(k)}=${encode(v)}`)
    .sort()
    .join("&");
  const sigBase = `${method.toUpperCase()}&${encode(urlWithoutQuery)}&${encode(paramStr)}`;
  const key = `${encode(cfg.apiSecret!)}&${encode(cfg.accessTokenSecret ?? "")}`;
  const signature = createHmac("sha1", key).update(sigBase).digest("base64");
  const parts = [
    `oauth_consumer_key="${encode(cfg.apiKey!)}"`,
    `oauth_nonce="${encode(oauthParams.oauth_nonce!)}"`,
    `oauth_signature_method="HMAC-SHA1"`,
    `oauth_timestamp="${oauthParams.oauth_timestamp}"`,
    `oauth_token="${encode(cfg.accessToken!)}"`,
    `oauth_version="1.0"`,
    `oauth_signature="${encode(signature)}"`,
  ];
  return `OAuth ${parts.join(", ")}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class XVideoClient {
  private cfg: XVideoClientConfig;

  constructor(cfg: XVideoClientConfig) {
    this.cfg = cfg;
  }

  get authMode(): AuthMode {
    return this.cfg.authMode;
  }

  private assertWriteAuth(action: string): void {
    if (this.cfg.authMode !== "oauth1") {
      throw new Error(
        `X ${action} requires OAuth 1.0a user-context credentials ` +
          `(X_VIDEO_API_KEY/X_VIDEO_API_SECRET/X_VIDEO_ACCESS_TOKEN/X_VIDEO_ACCESS_TOKEN_SECRET). ` +
          `The bearer token is read-only.`,
      );
    }
  }

  private async request(
    method: string,
    url: string,
    opts?: {
      query?: Record<string, string>;
      /** Extra params included in the OAuth1 signature (form fields). */
      signParams?: Record<string, string>;
      body?: BodyInit;
      contentType?: string;
      write?: boolean;
    },
  ): Promise<Response> {
    if (opts?.write) this.assertWriteAuth(`${method} ${url}`);

    const full = new URL(url);
    if (opts?.query) {
      for (const [k, v] of Object.entries(opts.query)) full.searchParams.set(k, v);
    }
    const urlWithoutQuery = `${full.origin}${full.pathname}`;

    let lastErr: string | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const headers: Record<string, string> = {};
      if (this.cfg.authMode === "bearer") {
        headers["Authorization"] = `Bearer ${this.cfg.bearerToken}`;
      } else {
        headers["Authorization"] = oauth1Header(method, urlWithoutQuery, {
          ...(opts?.query ?? {}),
          ...(opts?.signParams ?? {}),
        }, this.cfg);
      }
      if (opts?.contentType) headers["Content-Type"] = opts.contentType;

      const res = await fetch(full.toString(), { method, headers, body: opts?.body });
      if (res.ok) return res;

      const text = await res.text().catch(() => "");
      lastErr = `X API ${method} ${urlWithoutQuery} failed: ${res.status} ${text.slice(0, 300)}`;

      // Respect rate limits: honour x-rate-limit-reset, else back off.
      if (res.status === 429 || res.status >= 500) {
        if (attempt === 3) break;
        const reset = Number(res.headers.get("x-rate-limit-reset") ?? 0);
        const waitMs = reset > 0
          ? Math.min(Math.max(reset * 1000 - Date.now(), 1000), 120_000)
          : Math.min(1000 * 2 ** attempt, 30_000);
        await sleep(waitMs);
        continue;
      }
      throw new Error(lastErr);
    }
    throw new Error(lastErr ?? `X API ${method} ${urlWithoutQuery} failed`);
  }

  private async requestJson<T>(method: string, url: string, opts?: Parameters<XVideoClient["request"]>[2]): Promise<T> {
    const res = await this.request(method, url, opts);
    return (await res.json()) as T;
  }

  // ---- Reads (bearer or OAuth1) ----

  async lookupTweet(tweetId: string): Promise<TweetLookup> {
    const json = await this.requestJson<{
      data: { id: string; text: string; created_at: string; author_id?: string; attachments?: { media_keys?: string[] } };
      includes?: {
        users?: Array<{ id: string; username: string; name: string }>;
        media?: Array<{
          media_key: string;
          type: string;
          width?: number;
          height?: number;
          duration_ms?: number;
          preview_image_url?: string;
          variants?: MediaVariant[];
        }>;
      };
    }>("GET", `${API_BASE}/tweets/${tweetId}`, {
      query: {
        "tweet.fields": "author_id,created_at,public_metrics",
        "expansions": "author_id,attachments.media_keys",
        "media.fields": "variants,duration_ms,height,width,preview_image_url,type,url",
        "user.fields": "name,username",
      },
    });

    const author = json.includes?.users?.find((u) => u.id === json.data.author_id);
    const mediaByKey = new Map<string, TweetMedia>();
    for (const m of json.includes?.media ?? []) {
      mediaByKey.set(m.media_key, {
        mediaKey: m.media_key,
        type: m.type,
        width: m.width,
        height: m.height,
        durationMs: m.duration_ms,
        previewImageUrl: m.preview_image_url,
        variants: m.variants ?? [],
      });
    }
    const keys = json.data.attachments?.media_keys ?? [];
    return {
      id: json.data.id,
      text: json.data.text,
      createdAt: json.data.created_at,
      authorId: json.data.author_id ?? null,
      authorUsername: author?.username ?? null,
      media: keys.map((k) => mediaByKey.get(k)).filter((m): m is TweetMedia => Boolean(m)),
    };
  }

  async lookupUserByUsername(username: string): Promise<{ id: string; name: string; username: string }> {
    const json = await this.requestJson<{ data: { id: string; name: string; username: string } }>(
      "GET",
      `${API_BASE}/users/by/username/${encodeURIComponent(username)}`,
      { query: { "user.fields": "name,username,created_at" } },
    );
    return json.data;
  }

  async lookupUserTweets(
    userId: string,
    opts?: { maxResults?: number; paginationToken?: string },
  ): Promise<{ tweets: TweetLookup[]; nextToken?: string }> {
    const json = await this.requestJson<{
      data?: Array<{ id: string; text: string; created_at: string; author_id?: string; attachments?: { media_keys?: string[] } }>;
      includes?: {
        users?: Array<{ id: string; username: string }>;
        media?: Array<{
          media_key: string;
          type: string;
          width?: number;
          height?: number;
          duration_ms?: number;
          preview_image_url?: string;
          variants?: MediaVariant[];
        }>;
      };
      meta?: { next_token?: string };
    }>("GET", `${API_BASE}/users/${userId}/tweets`, {
      query: {
        "tweet.fields": "author_id,created_at,public_metrics",
        "expansions": "author_id,attachments.media_keys",
        "media.fields": "variants,duration_ms,height,width,preview_image_url,type,url",
        "user.fields": "name,username",
        exclude: "retweets,replies",
        max_results: String(Math.min(Math.max(opts?.maxResults ?? 10, 5), 100)),
        ...(opts?.paginationToken ? { pagination_token: opts.paginationToken } : {}),
      },
    });

    const mediaByKey = new Map<string, TweetMedia>();
    for (const m of json.includes?.media ?? []) {
      mediaByKey.set(m.media_key, {
        mediaKey: m.media_key,
        type: m.type,
        width: m.width,
        height: m.height,
        durationMs: m.duration_ms,
        previewImageUrl: m.preview_image_url,
        variants: m.variants ?? [],
      });
    }
    const authorUsername = json.includes?.users?.[0]?.username ?? null;
    const tweets: TweetLookup[] = (json.data ?? []).map((t) => ({
      id: t.id,
      text: t.text,
      createdAt: t.created_at,
      authorId: t.author_id ?? userId,
      authorUsername,
      media: (t.attachments?.media_keys ?? [])
        .map((k) => mediaByKey.get(k))
        .filter((m): m is TweetMedia => Boolean(m)),
    }));
    return { tweets, nextToken: json.meta?.next_token };
  }

  // ---- Chunked media upload (OAuth1 user context required) ----

  async mediaInit(totalBytes: number, mediaType = "video/mp4"): Promise<string> {
    const query = {
      command: "INIT",
      total_bytes: String(totalBytes),
      media_type: mediaType,
      media_category: "tweet_video",
    };
    const json = await this.requestJson<{
      media_id_string?: string;
      media_id?: string;
      data?: { id?: string; media_id_string?: string };
    }>("POST", UPLOAD_BASE, { query, write: true });
    const id = json.media_id_string ?? json.media_id ?? json.data?.media_id_string ?? json.data?.id;
    if (!id) throw new Error(`X media INIT response missing media id: ${JSON.stringify(json).slice(0, 300)}`);
    return String(id);
  }

  async mediaAppend(mediaId: string, chunk: Uint8Array, segmentIndex: number): Promise<void> {
    const form = new FormData();
    form.append("command", "APPEND");
    form.append("media_id", mediaId);
    form.append("segment_index", String(segmentIndex));
    form.append("media", new Blob([chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer], { type: "application/octet-stream" }));
    await this.request("POST", UPLOAD_BASE, {
      body: form,
      signParams: { command: "APPEND", media_id: mediaId, segment_index: String(segmentIndex) },
      write: true,
    });
  }

  async mediaFinalize(mediaId: string): Promise<Record<string, unknown>> {
    return this.requestJson("POST", UPLOAD_BASE, {
      query: { command: "FINALIZE", media_id: mediaId },
      write: true,
    });
  }

  async mediaStatus(mediaId: string): Promise<{
    state: string;
    progressPercent?: number;
    checkAfterSecs?: number;
    errorMessage?: string;
  }> {
    const json = await this.requestJson<{
      processing_info?: { state?: string; progress_percent?: number; check_after_secs?: number; error?: { message?: string } };
      state?: string;
    }>("GET", UPLOAD_BASE, {
      query: { command: "STATUS", media_id: mediaId },
      write: true,
    });
    const info = json.processing_info ?? {};
    return {
      state: info.state ?? json.state ?? "in_progress",
      progressPercent: info.progress_percent,
      checkAfterSecs: info.check_after_secs,
      errorMessage: info.error?.message,
    };
  }

  /** Poll STATUS until X finishes transcoding the uploaded video. */
  async waitForProcessing(mediaId: string, maxWaitMs = 300_000): Promise<void> {
    const start = Date.now();
    for (;;) {
      const status = await this.mediaStatus(mediaId);
      if (status.state === "succeeded") return;
      if (status.state === "failed") {
        throw new Error(`X media processing failed for ${mediaId}: ${status.errorMessage ?? "unknown error"}`);
      }
      if (Date.now() - start > maxWaitMs) {
        throw new Error(`Timed out waiting for X media processing of ${mediaId} (last state: ${status.state})`);
      }
      const waitMs = status.checkAfterSecs ? Math.max(status.checkAfterSecs * 1000, 2000) : 5000;
      await sleep(Math.min(waitMs, 30_000));
    }
  }

  /** Upload a whole in-memory/file buffer in 5 MB APPEND segments. */
  async uploadVideoChunks(
    data: Uint8Array,
    onProgress?: (sentBytes: number, totalBytes: number) => void,
  ): Promise<string> {
    const CHUNK = 5 * 1024 * 1024;
    const mediaId = await this.mediaInit(data.byteLength, "video/mp4");
    let segment = 0;
    for (let offset = 0; offset < data.byteLength; offset += CHUNK) {
      const chunk = data.subarray(offset, Math.min(offset + CHUNK, data.byteLength));
      await this.mediaAppend(mediaId, chunk, segment++);
      onProgress?.(Math.min(offset + CHUNK, data.byteLength), data.byteLength);
    }
    await this.mediaFinalize(mediaId);
    await this.waitForProcessing(mediaId);
    return mediaId;
  }

  // ---- Post / delete (OAuth1 user context required) ----

  async createPost(caption: string, mediaId?: string): Promise<string> {
    const body: Record<string, unknown> = { text: truncateCaption(caption) };
    if (mediaId) body.media = { media_ids: [mediaId] };
    const json = await this.requestJson<{ data: { id: string } }>("POST", `${API_BASE}/tweets`, {
      body: JSON.stringify(body),
      contentType: "application/json",
      write: true,
    });
    return json.data.id;
  }

  async deletePost(postId: string): Promise<void> {
    await this.request("DELETE", `${API_BASE}/tweets/${postId}`, { write: true });
  }
}

// ---- Client builders (single place that reads env; never hardcode secrets) ----

export function readClientFromEnv(): XVideoClient | null {
  const bearerToken = process.env.X_VIDEO_BEARER_TOKEN;
  if (bearerToken) return new XVideoClient({ authMode: "bearer", bearerToken });
  return writeClientFromEnv();
}

export function writeClientFromEnv(): XVideoClient | null {
  const apiKey = process.env.X_VIDEO_API_KEY;
  const apiSecret = process.env.X_VIDEO_API_SECRET;
  const accessToken = process.env.X_VIDEO_ACCESS_TOKEN;
  const accessTokenSecret = process.env.X_VIDEO_ACCESS_TOKEN_SECRET;
  if (apiKey && apiSecret && accessToken && accessTokenSecret) {
    return new XVideoClient({ authMode: "oauth1", apiKey, apiSecret, accessToken, accessTokenSecret });
  }
  return null;
}

export function isReadConfigured(): boolean {
  return Boolean(process.env.X_VIDEO_BEARER_TOKEN || writeClientFromEnv());
}

export function isWriteConfigured(): boolean {
  return Boolean(writeClientFromEnv());
}
