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
    const res = await fetch(url);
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

// Curated engaging direct MP4 videos per topic — using reliable W3C/W3Schools samples
// that work with CORS and auto-play. In production, replace with licensed content.
const NEWS_VIDEOS: Record<string, string> = {
  AI: "https://media.w3.org/2010/05/sintel/trailer.mp4",
  Tech: "https://media.w3.org/2010/05/video/movie_300.mp4",
  Science: "https://media.w3.org/2010/05/sintel/trailer.mp4",
  Space: "https://media.w3.org/2010/05/bunny/trailer.mp4",
  Finance: "https://www.w3schools.com/html/mov_bbb.mp4",
  Sports: "https://www.w3schools.com/html/mov_bbb.mp4",
  Gaming: "https://www.w3schools.com/html/movie.mp4",
  Music: "https://www.w3schools.com/html/mov_bbb.mp4",
  Climate: "https://media.w3.org/2010/05/bunny/trailer.mp4",
  World: "https://www.w3schools.com/html/mov_bbb.mp4",
  Local: "https://www.w3schools.com/html/mov_bbb.mp4",
};

// Assign distinct videos per topic from available pool
const TOPIC_VIDEO_MAP: Record<string, string> = {
  AI: NEWS_VIDEOS.AI,
  Tech: NEWS_VIDEOS.Tech,
  Science: NEWS_VIDEOS.Science,
  Space: NEWS_VIDEOS.Space,
  Finance: NEWS_VIDEOS.Finance,
  Sports: NEWS_VIDEOS.Sports,
  Gaming: NEWS_VIDEOS.Gaming,
  Music: NEWS_VIDEOS.Music,
  Climate: NEWS_VIDEOS.Climate,
  World: NEWS_VIDEOS.World,
  Local: NEWS_VIDEOS.Local,
};

// Return the direct MP4 video URL for a topic (falls back to world).
export function videoFor(topic: string, seed?: string): string {
  const pool = Object.values(NEWS_VIDEOS);
  if (!seed) return TOPIC_VIDEO_MAP[topic] ?? TOPIC_VIDEO_MAP.World!;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return pool[h % pool.length]!;
}