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

const TITLE_STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "this", "that", "are", "was", "were", "will",
  "have", "has", "your", "new", "more", "after", "over", "says", "said", "into",
  "about", "their", "what", "when", "then", "they", "would", "could", "should",
  "now", "its", "live", "video", "watch", "today", "latest", "first",
]);

function titleTokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (w) => w.length >= 4 && !TITLE_STOPWORDS.has(w) && !/\d/.test(w),
  );
}

function sharesToken(a: string, b: string): boolean {
  const bt = new Set(titleTokens(b));
  return titleTokens(a).some((t) => bt.has(t));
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
export function extractVideoFromHtml(html: string, baseUrl?: string, fragment = false): string | null {
  if (!html) return null;

  // Article headline, used to reject videos that belong to a different
  // story (related-video rails often carry their own VideoObject).
  let ogTitle: string | null = null;
  const m = html.match(/<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:title|twitter:title)["'][^>]*>/i);
  if (m) {
    const c = attrValue(m[0], "content");
    ogTitle = c ? clean(c) : null;
  }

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

  // 2. JSON-LD VideoObject (contentUrl preferred, then embedUrl). If the
  //    block names the video and that name shares no keyword with the
  //    article headline, it belongs to another story — skip it.
  const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let sm: RegExpExecArray | null;
  while ((sm = scriptRe.exec(html)) !== null) {
    const block = sm[1]!;
    if (!/VideoObject/i.test(block)) continue;
    const nameMatch = block.match(/["']name["']\s*:\s*["']([^"']+)["']/);
    const videoName = nameMatch ? clean(nameMatch[1]!) : null;
    if (videoName && ogTitle && !sharesToken(videoName, ogTitle)) continue;
    for (const key of ["contentUrl", "embedUrl"]) {
      const keyRe = new RegExp(`["']${key}["']\\s*:\\s*["']([^"']+)["']`, "g");
      let km: RegExpExecArray | null;
      while ((km = keyRe.exec(block)) !== null) {
        const normalized = normalizeVideoUrl(km[1]!, baseUrl);
        if (normalized) return normalized;
      }
    }
  }

  // 3. <video src> / <source src> direct files (data-src = lazy-loaded
  //    player). Restricted to the <article> body when present: players in
  //    rails/sidebars are recommendations or ads, not this article's video.
  const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const bodyHtml = articleMatch ? articleMatch[1]! : html;
  const mediaTagRe = /<(?:video|source)\b[^>]*>/gi;
  let tm: RegExpExecArray | null;
  while ((tm = mediaTagRe.exec(bodyHtml)) !== null) {
    const src = attrValue(tm[0], "src") ?? attrValue(tm[0], "data-src");
    const normalized = src ? normalizeVideoUrl(src, baseUrl) : null;
    if (normalized) return normalized;
  }

  // 4. Known-player iframes (YouTube/Vimeo/Dailymotion embeds in the article;
  //    many outlets lazy-load them via data-src instead of src)
  const iframeRe = /<iframe\b[^>]*>/gi;
  let im: RegExpExecArray | null;
  while ((im = iframeRe.exec(bodyHtml)) !== null) {
    const src = attrValue(im[0], "src") ?? attrValue(im[0], "data-src");
    const normalized = src ? normalizeVideoUrl(src, baseUrl) : null;
    if (normalized) return normalized;
  }

  // 5. Linked watch URLs. On a full page these are usually share/related
  //    links, so only trust them inside <article>; in an RSS item fragment
  //    a watch link in the item's own HTML IS the item's video.
  if (articleMatch || fragment) {
    const watchRe =
      /(?:href|src)\s*=\s*["']([^"']*(?:youtube\.com\/watch|youtu\.be\/|vimeo\.com\/\d+|dailymotion\.com\/video\/)[^"']*)["']/gi;
    let wm: RegExpExecArray | null;
    while ((wm = watchRe.exec(bodyHtml)) !== null) {
      const normalized = normalizeVideoUrl(wm[1]!, baseUrl);
      if (normalized) return normalized;
    }
  }

  return null;
}
