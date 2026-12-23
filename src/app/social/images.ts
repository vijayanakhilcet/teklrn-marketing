type WikiPage = { imageinfo?: { thumburl?: string; url?: string }[] };
type WikiResp = { query?: { pages?: Record<string, WikiPage> } };

const mem = new Map<string, string>();
// v2: v1 cached 800px-wide thumbs; bump to drop them.
const KEY = "teklrn-social-imgs-hires";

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

// High-resolution gate: false only when the URL itself declares a width
// below 1024 (w=/width= params, WxH segments, Wikimedia px thumbs, picsum
// size segments, or a trailing /<width>.jpg CDN rendition). URLs carrying
// no declared size are assumed full-size (typical for news media URLs).
export function isHighResImage(url: string): boolean {
  if (!url) return false;
  // YouTube default thumbnails (hqdefault/sddefault/mqdefault) are low-res
  // (480x360 / 640x480 / 320x180) — never treat them as high resolution.
  if (/youtube\.com\/thumbnail|ytimg\.com\/vi\/(?:[^/]+\/)?(?:hqdefault|sddefault|mqdefault|resized|default)\.jpg/i.test(url)) return false;
  // CDN thumbnail renditions (phys.org tmb, Reuters/Wikimedia thumb, etc.)
  // are small preview images — reject them so they never become post art.
  if (/(?:^|\/)(?:tmb|thumb|thumbnail|small|preview|ico|icon)(\/|$)/i.test(url)) return false;
  // Known low-res width segments in path (e.g. BBC standard/240, /320/, /480/).
  if (/(?:^|\/)(?:240|320|480|640)(?:\/|$)/i.test(url)) return false;
  let m = url.match(/[?&](?:w|width)=(\d+)/i);
  if (m) return Number(m[1]) >= 1024;
  m = url.match(/-(\d+)px/i);
  if (m) return Number(m[1]) >= 1024;
  if (/picsum\.photos/.test(url)) {
    m = url.match(/\/(\d{3,4})\/(\d{3,4})(?:[?#]|$)/);
    return m ? Number(m[1]) >= 1024 : true;
  }
  m = url.match(/\/(\d+)x(\d+)(?:[/?#]|$)/);
  if (m) return Number(m[1]) >= 1024;
  m = url.match(/\/(\d{2,4})\.(?:jpg|jpeg|png|webp)(?:[?#]|$)/i);
  if (m) return Number(m[1]) >= 1024;
  return true;
}

// Upgrade a known thumbnail URL to a high-resolution rendition instead of
// discarding it: BBC ichef width segments, generic w=/width= query params
// (WordPress Photon, Pexels, Unsplash…), and picsum size segments.
export function upgradeImageUrl(url: string): string {
  if (!url) return url;
  let out = url;
  // Upgrade YouTube default thumbnails to maxresdefault (1920x1080) so video
  // source images are true HD instead of the 480x360 hqdefault.
  out = out.replace(
    /(ytimg\.com\/vi\/)([^\/]+)\/(?:hqdefault|sddefault|mqdefault|resized|default)\.jpg/i,
    "$1$2/maxresdefault.jpg",
  );
  // Upgrade BBC ichef renditions to 1280px width (handles /news/ and /ace/
  // paths like standard/240).
  out = out.replace(
    /(ichef\.bbci\.co\.uk\/)([^\/]+\/)(\d+)(\/)/,
    (m, pre: string, mid: string, w: string, post: string) => (Number(w) < 1280 ? `${pre}${mid}1280${post}` : m),
  );
  out = out.replace(/([?&](?:w|width)=)(\d+)/i, (m, pre: string, w: string) =>
    Number(w) < 1600 ? `${pre}1600` : m,
  );
  if (/picsum\.photos/.test(out)) {
    out = out.replace(/\/(\d{3,4})\/(\d{3,4})(?:[?#]|$)/, (m, w: string) =>
      Number(w) < 1600 ? m.replace(`/${w}/`, "/1600/") : m,
    );
  }
  return out;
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
      `&iiurlwidth=1600&format=json&origin=*`;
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

  const fallback = `https://picsum.photos/seed/${encodeURIComponent(topic)}/1600/900`;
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
    "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=1600&q=80",
    "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=1600&q=80",
    "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=1600&q=80",
  ],
  Tech: [
    "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=1600&q=80",
    "https://images.unsplash.com/photo-1531297474446-d79d4e9c175d?w=1600&q=80",
    "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1600&q=80",
  ],
  Science: [
    "https://images.unsplash.com/photo-1531992838007-3bd11e5ec7d5?w=1600&q=80",
    "https://images.unsplash.com/photo-1532384343378-39c939f8e4b3?w=1600&q=80",
    "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=1600&q=80",
  ],
  Space: [
    "https://images.unsplash.com/photo-1534428454301-7d2d99044649?w=1600&q=80",
    "https://images.unsplash.com/photo-1462331940025-496dfbf57554?w=1600&q=80",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=80",
  ],
  Finance: [
    "https://images.unsplash.com/photo-1611974810028-a9489345e86f?w=1600&q=80",
    "https://images.unsplash.com/photo-1556740734-927190a96554?w=1600&q=80",
    "https://images.unsplash.com/photo-1579621970563-ebec7569ff3e?w=1600&q=80",
  ],
  Sports: [
    "https://images.unsplash.com/photo-1526504100236-325379570f63?w=1600&q=80",
    "https://images.unsplash.com/photo-1551608214-aa0d39a201c5?w=1600&q=80",
    "https://images.unsplash.com/photo-1574628012073-827280203270?w=1600&q=80",
  ],
  Gaming: [
    "https://images.unsplash.com/photo-1550745166-5bc09b2981d1?w=1600&q=80",
    "https://images.unsplash.com/photo-1542751371-adc38447a08f?w=1600&q=80",
    "https://images.unsplash.com/photo-1593046739879-f739c9586a3b?w=1600&q=80",
  ],
  Music: [
    "https://images.unsplash.com/photo-1514525990743-26859979f363?w=1600&q=80",
    "https://images.unsplash.com/photo-1493224554174-65bf7699a725?w=1600&q=80",
    "https://images.unsplash.com/photo-1510727500047-f19702887fbe?w=1600&q=80",
  ],
  Climate: [
    "https://images.unsplash.com/photo-1532897614387-02c8553c2934?w=1600&q=80",
    "https://images.unsplash.com/photo-1518387810885-8b91383eb8f7?w=1600&q=80",
    "https://images.unsplash.com/photo-1556004912-82048da0e57e?w=1600&q=80",
  ],
  World: [
    "https://images.unsplash.com/photo-1518484869987-030065968e6f?w=1600&q=80",
    "https://images.unsplash.com/photo-1517694712252-126c66537067?w=1600&q=80",
    "https://images.unsplash.com/photo-1529147677997-9c092150e8e9?w=1600&q=80",
  ],
  Social: [
    "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=1600&q=80",
    "https://images.unsplash.com/photo-1633434703518-66282fa0e6f6?w=1600&q=80",
    "https://images.unsplash.com/photo-1565542952483-65386c46c879?w=1600&q=80",
  ],
  Local: [
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1600&q=80",
    "https://images.unsplash.com/photo-1544965656-p0444813900f?w=1600&q=80",
    "https://images.unsplash.com/photo-1556761175-5b743d885026?w=1600&q=80",
  ],
};

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

// Deterministic high-resolution (>=1920px longest edge) image URL for a post
// topic/title. Uses the curated per-topic Unsplash set (upgraded to w=1920) or
// a topic/title-seeded picsum fallback. Never a keyword/placeholder.
export function postImageUrl(topic: string, title?: string): string {
  const pool = STOCK_IMAGES[topic] ?? STOCK_IMAGES.World ?? [];
  if (pool.length > 0) return pool[hashStr(topic) % pool.length].replace(/w=\d+/, "w=1920");
  const seed = encodeURIComponent(`${topic}|${title ?? ""}`);
  return `https://picsum.photos/seed/${seed}/1920/1080`;
}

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
      .map((p: { src?: { large2x?: string; large?: string } }) => p.src?.large2x ?? p.src?.large)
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
    return (data.hits ?? [])
      .map((h: { largeImageURL?: string; webformatURL?: string }) => h.largeImageURL ?? h.webformatURL)
      .filter(Boolean);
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

  // Curated high-res stock images per topic — always topic-appropriate and
  // high-resolution (Unsplash). Prefer these over broad Wikimedia lookups
  // that can return off-topic first hits (e.g. IMF -> coffee cup).
  const stock = STOCK_IMAGES[topic] ?? STOCK_IMAGES.World;
  if (stock.length > 0) {
    images.push(...stock.slice(0, 3));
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

  // Final fallback: topic-seeded picsum stock images
  if (images.length === 0) {
    images.push(`https://picsum.photos/seed/${encodeURIComponent(topic)}/${encodeURIComponent(eventTitle ?? "")}/1600/900`);
  }

  // Deduplicate, keep high-resolution only, cap images
  const uniqueImages = images.filter((img, idx, arr) => arr.indexOf(img) === idx).slice(0, 4);
  const hires = uniqueImages.filter(isHighResImage);
  if (hires.length > 0) return { images: hires };
  return { images: (STOCK_IMAGES[topic] ?? STOCK_IMAGES.World).slice(0, 4) };
}
