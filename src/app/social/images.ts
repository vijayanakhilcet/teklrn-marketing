type WikiPage = { imageinfo?: { thumburl?: string; url?: string }[] };
type WikiResp = { query?: { pages?: Record<string, WikiPage> } };

const mem = new Map<string, string>();
const KEY = "teklrn-social-imgs";

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

function save(map: Record<string, string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

// Resolve a real news image for a topic using Wikimedia Commons (free, no key,
// CORS-enabled). Cached in memory + localStorage; falls back to a stock photo.
export async function resolveImage(topic: string): Promise<string> {
  if (mem.has(topic)) return mem.get(topic)!;

  const stored = load();
  if (stored[topic]) {
    mem.set(topic, stored[topic]);
    return stored[topic]!;
  }

  try {
    const q = encodeURIComponent(topic);
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${q}&gsrnamespace=6&gsrlimit=1&prop=imageinfo&iiprop=url` +
      `&iiurlwidth=800&format=json&origin=*`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = (await res.json()) as WikiResp;
      const page = Object.values(data.query?.pages ?? {})[0];
      const info = page?.imageinfo?.[0];
      const hit = info?.thumburl || info?.url;
      if (hit) {
        mem.set(topic, hit);
        stored[topic] = hit;
        save(stored);
        return hit;
      }
    }
  } catch {
    // fall through to stock photo
  }

  const fallback = `https://picsum.photos/seed/${encodeURIComponent(topic)}/800/400`;
  mem.set(topic, fallback);
  stored[topic] = fallback;
  save(stored);
  return fallback;
}

// High-resolution fallback stock images per topic (no API key required).
// NOTE: there is deliberately no stock *video* pool. A post only carries a
// video when the video comes from the post's own source (RSS enclosure, the
// linked news article's embedded video — see /api/social/article-video —
// Reddit's own media, or a video_url stored on the post row) — never a
// generic/seeded clip.
const STOCK_IMAGES: Record<string, string[]> = {
  AI: [
    "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&q=80",
    "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800&q=80",
    "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800&q=80",
  ],
  Tech: [
    "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&q=80",
    "https://images.unsplash.com/photo-1531297474446-d79d4e9c175d?w=800&q=80",
    "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&q=80",
  ],
  Science: [
    "https://images.unsplash.com/photo-1531992838007-3bd11e5ec7d5?w=800&q=80",
    "https://images.unsplash.com/photo-1532384343378-39c939f8e4b3?w=800&q=80",
    "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&q=80",
  ],
  Space: [
    "https://images.unsplash.com/photo-1534428454301-7d2d99044649?w=800&q=80",
    "https://images.unsplash.com/photo-1462331940025-496dfbf57554?w=800&q=80",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80",
  ],
  Finance: [
    "https://images.unsplash.com/photo-1611974810028-a9489345e86f?w=800&q=80",
    "https://images.unsplash.com/photo-1556740734-927190a96554?w=800&q=80",
    "https://images.unsplash.com/photo-1579621970563-ebec7569ff3e?w=800&q=80",
  ],
  Sports: [
    "https://images.unsplash.com/photo-1526504100236-325379570f63?w=800&q=80",
    "https://images.unsplash.com/photo-1551608214-aa0d39a201c5?w=800&q=80",
    "https://images.unsplash.com/photo-1574628012073-827280203270?w=800&q=80",
  ],
  Gaming: [
    "https://images.unsplash.com/photo-1550745166-5bc09b2981d1?w=800&q=80",
    "https://images.unsplash.com/photo-1542751371-adc38447a08f?w=800&q=80",
    "https://images.unsplash.com/photo-1593046739879-f739c9586a3b?w=800&q=80",
  ],
  Music: [
    "https://images.unsplash.com/photo-1514525990743-26859979f363?w=800&q=80",
    "https://images.unsplash.com/photo-1493224554174-65bf7699a725?w=800&q=80",
    "https://images.unsplash.com/photo-1510727500047-f19702887fbe?w=800&q=80",
  ],
  Climate: [
    "https://images.unsplash.com/photo-1532897614387-02c8553c2934?w=800&q=80",
    "https://images.unsplash.com/photo-1518387810885-8b91383eb8f7?w=800&q=80",
    "https://images.unsplash.com/photo-1556004912-82048da0e57e?w=800&q=80",
  ],
  World: [
    "https://images.unsplash.com/photo-1518484869987-030065968e6f?w=800&q=80",
    "https://images.unsplash.com/photo-1517694712252-126c66537067?w=800&q=80",
    "https://images.unsplash.com/photo-1529147677997-9c092150e8e9?w=800&q=80",
  ],
  Social: [
    "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=800&q=80",
    "https://images.unsplash.com/photo-1633434703518-66282fa0e6f6?w=800&q=80",
    "https://images.unsplash.com/photo-1565542952483-65386c46c879?w=800&q=80",
  ],
  Local: [
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80",
    "https://images.unsplash.com/photo-1544965656-p0444813900f?w=800&q=80",
    "https://images.unsplash.com/photo-1556761175-5b743d885026?w=800&q=80",
  ],
};

// Pexels API (requires NEXT_PUBLIC_PEXELS_API_KEY env var).
async function fetchPexelsImages(query: string, perPage = 3): Promise<string[]> {
  const key = process.env.NEXT_PUBLIC_PEXELS_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=landscape`,
      { headers: { Authorization: key }, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.photos ?? [])
      .map((p: { src?: { large?: string } }) => p.src?.large)
      .filter(Boolean);
  } catch {
    return [];
  }
}

// Pixabay API (requires NEXT_PUBLIC_PIXABAY_API_KEY env var).
async function fetchPixabayImages(query: string, perPage = 3): Promise<string[]> {
  const key = process.env.NEXT_PUBLIC_PIXABAY_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(
      `https://pixabay.com/api/?key=${key}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&per_page=${perPage}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.hits ?? []).map((h: { webformatURL?: string }) => h.webformatURL).filter(Boolean);
  } catch {
    return [];
  }
}

// Fetch images for a topic. Tries Pexels/Pixabay first, falls back to
// Wikimedia + stock URLs. Always returns at least one image, never a video:
// videos are only attached by the caller from the post's own source.
export interface MediaResult {
  images: string[];
}

export async function fetchMediaForTopic(topic: string, eventTitle?: string): Promise<MediaResult> {
  const query = [eventTitle ?? topic, topic].filter(Boolean).join(" ");
  const images: string[] = [];

  // Try Pexels images
  const pexelsImgs = await fetchPexelsImages(query);
  images.push(...pexelsImgs);

  // Try Pixabay images if we need more
  if (images.length < 3) {
    const pixabayImgs = await fetchPixabayImages(query);
    images.push(...pixabayImgs);
  }

  // Fallback: Wikimedia Commons for images
  if (images.length === 0) {
    try {
      const wikiImg = await resolveImage(query);
      images.push(wikiImg);
    } catch {
      /* ignore */
    }
  }

  // Final fallback: stock images per topic
  if (images.length === 0) {
    images.push(...(STOCK_IMAGES[topic] ?? STOCK_IMAGES.World));
  }

  // Deduplicate and cap images
  const uniqueImages = images.filter((img, idx, arr) => arr.indexOf(img) === idx).slice(0, 4);

  return { images: uniqueImages };
}

// ---------------------------------------------------------------------------
// Related-video search (no API keys, no X):
// Finds a genuinely related free video for a post from public archives —
// Wikimedia Commons first (CORS-open, direct files), Internet Archive as
// fallback. A candidate is only attached when its title shares enough of
// the post title's keywords; otherwise the post simply has no video.
// ---------------------------------------------------------------------------

const VIDEO_STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "this", "that", "are", "was", "were", "will", "have", "has",
  "your", "you", "new", "more", "most", "after", "before", "during", "over", "amid", "says", "said",
  "into", "onto", "about", "their", "what", "when", "then", "them", "they", "would", "could", "should",
  "now", "its", "it", "on", "in", "at", "to", "of", "a", "an", "as", "by", "or", "per", "via",
  "twitter", "video", "watch", "live", "breaking", "hello", "goodbye", "today", "flying", "last",
  "rolls", "rollout", "unveils", "unveiled", "releases", "released", "hits", "hit", "record",
  "latest", "announces", "announced", "ahead", "upon", "than",
  "get", "got", "time", "way", "back", "make", "makes", "made", "take", "takes", "see", "sees",
  "look", "looks", "want", "wants", "need", "needs", "help", "helps", "know", "knows",
]);

function titleKeywords(text: string, limit = 8): string[] {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const out: string[] = [];
  for (const w of words) {
    if (/\d/.test(w)) continue; // codes/years: 2160p, svs14659, 2026…
    if (w.length < 3 && !["ai", "ml", "ev", "vr", "ar", "x"].includes(w)) continue;
    if (VIDEO_STOPWORDS.has(w)) continue;
    if (!out.includes(w)) out.push(w);
  }
  return out.slice(0, limit);
}

/**
 * Best Commons search terms for a title: a repeated adjacent keyword pair
 * ("europa clipper" ... "europa clipper") is the topic phrase; otherwise
 * the first three content keywords.
 */
function commonsQueryTerms(title: string): string[] {
  const seq = titleKeywords(title, 24);
  const raw = title.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (let i = 0; i + 1 < raw.length; i++) {
    const a = raw[i]!;
    const b = raw[i + 1]!;
    if (VIDEO_STOPWORDS.has(a) || VIDEO_STOPWORDS.has(b) || /\d/.test(a) || /\d/.test(b)) continue;
    if (a.length < 3 || b.length < 3) continue;
    let count = 0;
    for (let j = 0; j + 1 < raw.length; j++) {
      if (raw[j] === a && raw[j + 1] === b) count++;
    }
    if (count > 1) return [a, b];
  }
  return seq.slice(0, 3);
}

function keywordMatch(postKw: string[], candidateTitle: string): { hits: number; score: number; strong: boolean } {
  const cleaned = candidateTitle.replace(/\.[a-z0-9]+$/i, "").replace(/\([^)]*\)/g, " ").replace(/[_-]+/g, " ");
  const candKw = titleKeywords(cleaned);
  const hitWords = postKw.filter((k) => candKw.includes(k));
  const hits = hitWords.length;
  const maxHitLen = hitWords.reduce((m, w) => Math.max(m, w.length), 0);
  return {
    hits,
    score: candKw.length ? hits / candKw.length : 0,
    // Strong = at least 3 shared keywords, or 2 including a distinctive
    // long keyword (europa, clipper, artemis…), or high title overlap.
    strong: hits >= 3 || (hits >= 2 && maxHitLen >= 6) || (hits >= 2 && candKw.length > 0 && hits / candKw.length >= 0.4),
  };
}

const relatedMem = new Map<string, string | null>();
const RELATED_KEY = "teklrn-social-related-videos-v1";

function loadRelated(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(RELATED_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveRelated(map: Record<string, string>) {
  try {
    localStorage.setItem(RELATED_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

async function commonsSearch(postKw: string[], queryTerms: string[]): Promise<string | null> {
  const q = encodeURIComponent(`${queryTerms.join(" ")} filetype:video`);
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
    `&gsrsearch=${q}&gsrnamespace=6&gsrlimit=10&prop=imageinfo` +
    `&iiprop=url|mime|size|width|height&format=json&origin=*`;
  const res = await fetch(url, {
    headers: { "User-Agent": "TeklrnSocial/1.0 (https://teklrn.com/social)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: { pages?: Record<string, { title?: string; imageinfo?: Array<{ url?: string; mime?: string; width?: number; height?: number; size?: number }> }> };
  };
  const pages = Object.values(data.query?.pages ?? {});
  const candidates = pages
    .map((p) => ({ title: p.title?.replace(/^File:/i, "") ?? "", info: p.imageinfo?.[0] }))
    .filter((c) => c.info?.url && c.info?.mime?.startsWith("video/") && (c.info.width ?? 0) >= 320);
  const scored = candidates
    .map((c) => ({ ...c, ...keywordMatch(postKw, c.title) }))
    .filter((c) => c.strong)
    .sort((a, b) => {
      if (b.hits !== a.hits) return b.hits - a.hits;
      // Prefer MP4: universally decodable. Many Commons WebMs (VP9) never
      // play in Safari, which looks like a broken video.
      const aMp4 = a.info!.mime === "video/mp4" ? 1 : 0;
      const bMp4 = b.info!.mime === "video/mp4" ? 1 : 0;
      if (aMp4 !== bMp4) return bMp4 - aMp4;
      // Then smaller renditions first (fast start): <=720p originals,
      // then <=1080p; 4K originals are hundreds of MB and stall playback.
      const rank = (w: number) => (w <= 1280 ? 0 : w <= 1920 ? 1 : 2);
      const ra = rank(a.info!.width ?? 0);
      const rb = rank(b.info!.width ?? 0);
      if (ra !== rb) return ra - rb;
      return (a.info!.size ?? 0) - (b.info!.size ?? 0);
    });
  return scored[0]?.info?.url ?? null;
}

async function archiveVideo(postKw: string[]): Promise<string | null> {
  const q = `${postKw.slice(0, 4).join("+AND+")}+AND+mediatype:(movies)`;
  const searchUrl = `https://archive.org/advancedsearch.php?q=${q}&fl[]=identifier,title&rows=8&page=1&output=json`;
  const res = await fetch(searchUrl, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) return null;
  const data = (await res.json()) as { response?: { docs?: Array<{ identifier?: string; title?: string }> } };
  const docs = (data.response?.docs ?? []).filter((d) => d.identifier && d.title);
  const scored = docs
    .map((d) => ({ ...d, ...keywordMatch(postKw, d.title!) }))
    .filter((d) => d.strong)
    .sort((a, b) => b.hits - a.hits || b.score - a.score);
  const best = scored[0];
  if (!best?.identifier) return null;

  const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(best.identifier)}`, {
    signal: AbortSignal.timeout(12000),
  });
  if (!metaRes.ok) return null;
  const meta = (await metaRes.json()) as { files?: Array<{ name?: string; format?: string; size?: string }> };
  const mp4s = (meta.files ?? []).filter((f) => f.name?.toLowerCase().endsWith(".mp4"));
  if (!mp4s.length) return null;
  const preferred =
    mp4s.find((f) => f.name!.includes("512kb") || /_512\./.test(f.name!)) ??
    // Otherwise the smallest MP4 derivative (fast start; the full-size
    // master file can be hundreds of MB / hours long).
    [...mp4s].sort((a, b) => Number(a.size ?? 0) - Number(b.size ?? 0))[0] ??
    mp4s[0];
  return `https://archive.org/download/${best.identifier}/${encodeURIComponent(preferred!.name!)}`;
}

/**
 * Find a related free video for a post title from Wikimedia Commons /
 * Internet Archive (no API keys). Returns null when nothing matches
 * strictly enough — posts without a related video show none.
 */
export async function searchRelatedVideo(title: string): Promise<string | null> {
  const key = title.trim().toLowerCase();
  if (relatedMem.has(key)) return relatedMem.get(key) ?? null;
  const stored = loadRelated();
  if (key in stored) {
    const hit = stored[key] ? stored[key]! : null;
    relatedMem.set(key, hit);
    return hit;
  }

  const kw = titleKeywords(title);
  let video: string | null = null;
  if (kw.length >= 2) {
    const queries: string[][] = [];
    const broad = kw.slice(0, 6);
    const focused = commonsQueryTerms(title);
    if (broad.join(" ") !== focused.join(" ")) queries.push(broad, focused);
    else queries.push(broad);
    for (const queryTerms of queries) {
      try {
        video = await commonsSearch(kw, queryTerms);
      } catch {
        video = null;
      }
      if (video) break;
    }
    if (!video) {
      try {
        video = await archiveVideo(kw);
      } catch {
        video = null;
      }
    }
  }

  relatedMem.set(key, video);
  stored[key] = video ?? "";
  saveRelated(stored);
  return video;
}
