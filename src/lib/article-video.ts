// Extract a news article's OWN embedded video from its HTML.
// Used server-side (article pages block browser CORS) via
// /api/social/article-video, and client-side on RSS item HTML.
//
// Only three kinds of result are returned, so MediaPlayer can render them:
//   - a direct media file (mp4/webm/mov/m4v)
//   - a YouTube embed URL
//   - a Vimeo/Dailymotion embed URL
// Anything else (HLS playlists, Brightcove/unknown players, ad creatives)
// is skipped — the post then simply falls back to a related archive video.

function clean(raw: string): string {
  return raw
    .trim()
    .replace(/&amp;/g, "&")
    .replace(/\\u002F/g, "/")
    .replace(/\\\//g, "/")
    .replace(/&quot;/g, '"');
}

const AD_HOST_SUFFIXES = [
  "doubleclick.net",
  "googlesyndication.com",
  "amazon-adsystem.com",
  "scorecardresearch.com",
  "adsystem.com",
];

export function normalizeVideoUrl(raw: string, baseUrl?: string): string | null {
  const cleaned = clean(raw);
  if (!cleaned || cleaned.startsWith("data:") || cleaned.startsWith("blob:")) return null;

  let u: URL;
  try {
    u = baseUrl ? new URL(cleaned, baseUrl) : new URL(cleaned);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;

  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (AD_HOST_SUFFIXES.some((h) => host.endsWith(h))) return null;
  if (host.includes("adservice") || host.includes("adsegment")) return null;

  const path = u.pathname;

  // YouTube (watch / embed / shorts / youtu.be) -> embed URL
  if (host === "youtu.be" || host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    const id =
      host === "youtu.be"
        ? path.split("/").filter(Boolean)[0]
        : u.searchParams.get("v") ?? path.match(/\/(?:embed|shorts|v)\/([\w-]{6,})/)?.[1];
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }

  // Vimeo -> player URL
  if (host.endsWith("vimeo.com")) {
    const id = path.match(/video\/(\d+)/)?.[1] ?? path.match(/^\/(\d{6,})/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }

  // Dailymotion -> embed URL
  if (host.endsWith("dailymotion.com") || host === "dai.ly") {
    const id = path.match(/video\/([\w]+)/)?.[1] ?? path.split("/").filter(Boolean).pop();
    return id ? `https://www.dailymotion.com/embed/video/${id}` : null;
  }

  // Direct media files. .m3u8 (HLS) is deliberately excluded: Chrome/Edge
  // cannot play it in a plain <video> tag and it renders as a dead player.
  if (/\.(mp4|webm|mov|m4v)$/i.test(path)) return u.toString();

  return null;
}

function attrValue(tag: string, attr: string): string | null {
  const m = tag.match(new RegExp(`${attr}\\s*=\\s*["']([^"']+)["']`, "i"));
  return m ? m[1]! : null;
}

/**
 * Find the article's own video in a chunk of HTML (full article page or an
 * RSS item's description). Priority: og:video meta -> JSON-LD VideoObject
 * -> <video>/<source> file -> known-player iframe -> linked watch URL.
 */
export function extractVideoFromHtml(html: string, baseUrl?: string): string | null {
  if (!html) return null;

  // 1. og:video / og:video:secure_url / twitter:player meta tags
  const metaRe = /<meta\b[^>]*>/gi;
  let mm: RegExpExecArray | null;
  while ((mm = metaRe.exec(html)) !== null) {
    const tag = mm[0];
    const prop = attrValue(tag, "property") ?? attrValue(tag, "name");
    if (prop && /^(og:video(?::secure_url)?|twitter:player)$/i.test(prop)) {
      const content = attrValue(tag, "content");
      const normalized = content ? normalizeVideoUrl(content, baseUrl) : null;
      if (normalized) return normalized;
    }
  }

  // 2. JSON-LD VideoObject (contentUrl preferred, then embedUrl)
  const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let sm: RegExpExecArray | null;
  while ((sm = scriptRe.exec(html)) !== null) {
    const block = sm[1]!;
    if (!/VideoObject/i.test(block)) continue;
    for (const key of ["contentUrl", "embedUrl"]) {
      const keyRe = new RegExp(`["']${key}["']\\s*:\\s*["']([^"']+)["']`, "g");
      let km: RegExpExecArray | null;
      while ((km = keyRe.exec(block)) !== null) {
        const normalized = normalizeVideoUrl(km[1]!, baseUrl);
        if (normalized) return normalized;
      }
    }
  }

  // 3. <video src> / <source src> direct files (data-src = lazy-loaded player)
  const mediaTagRe = /<(?:video|source)\b[^>]*>/gi;
  let tm: RegExpExecArray | null;
  while ((tm = mediaTagRe.exec(html)) !== null) {
    const src = attrValue(tm[0], "src") ?? attrValue(tm[0], "data-src");
    const normalized = src ? normalizeVideoUrl(src, baseUrl) : null;
    if (normalized) return normalized;
  }

  // 4. Known-player iframes (YouTube/Vimeo/Dailymotion embeds in the article;
  //    many outlets lazy-load them via data-src instead of src)
  const iframeRe = /<iframe\b[^>]*>/gi;
  let im: RegExpExecArray | null;
  while ((im = iframeRe.exec(html)) !== null) {
    const src = attrValue(im[0], "src") ?? attrValue(im[0], "data-src");
    const normalized = src ? normalizeVideoUrl(src, baseUrl) : null;
    if (normalized) return normalized;
  }

  // 5. Linked watch URLs (common in RSS descriptions)
  const watchRe =
    /(?:href|src)\s*=\s*["']([^"']*(?:youtube\.com\/watch|youtu\.be\/|vimeo\.com\/\d+|dailymotion\.com\/video\/)[^"']*)["']/gi;
  let wm: RegExpExecArray | null;
  while ((wm = watchRe.exec(html)) !== null) {
    const normalized = normalizeVideoUrl(wm[1]!, baseUrl);
    if (normalized) return normalized;
  }

  return null;
}
