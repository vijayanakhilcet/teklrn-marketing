import { personas, brandPosters, type Persona, type BrandPoster } from "@/app/social/data";
import type { PostView, Profile } from "@/lib/social-store";
import { fetchMediaForTopic, isHighResImage, upgradeImageUrl } from "@/app/social/images";
import { extractVideoFromHtml } from "@/lib/article-video";

type Feed = {
  url: string;
  topic: string;
  outlet: string;
  weight?: number;
  minQuality?: number;
  // Interview shows: keep only videos that are interviews with a named tech
  // personality (see matchTechPersonality), skip Shorts, cap items kept.
  interview?: boolean;
  maxItems?: number;
};

const FEEDS: Feed[] = [
  // Major news outlets
  { url: "https://feeds.bbci.co.uk/news/world/rss.xml", topic: "World", outlet: "BBC", weight: 1.0 },
  { url: "https://feeds.bbci.co.uk/news/technology/rss.xml", topic: "Tech", outlet: "BBC", weight: 1.0 },
  { url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", topic: "Science", outlet: "BBC", weight: 1.0 },
  { url: "https://feeds.bbci.co.uk/news/business/rss.xml", topic: "Finance", outlet: "BBC", weight: 1.0 },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml", topic: "Tech", outlet: "NYT", weight: 1.0 },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Science.xml", topic: "Science", outlet: "NYT", weight: 1.0 },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", topic: "World", outlet: "NYT", weight: 1.0 },
  { url: "https://techcrunch.com/feed/", topic: "Tech", outlet: "TechCrunch", weight: 1.2 },
  { url: "https://www.theverge.com/rss/index.xml", topic: "Tech", outlet: "The Verge", weight: 1.1 },
  { url: "https://www.wired.com/feed/rss", topic: "Tech", outlet: "Wired", weight: 1.0 },
  { url: "https://www.theguardian.com/world/rss", topic: "World", outlet: "Guardian", weight: 1.0 },
  { url: "https://www.theguardian.com/technology/rss", topic: "Tech", outlet: "Guardian", weight: 1.0 },
  { url: "https://www.theguardian.com/science/rss", topic: "Science", outlet: "Guardian", weight: 1.0 },
  { url: "https://www.theguardian.com/business/rss", topic: "Finance", outlet: "Guardian", weight: 1.0 },
  { url: "https://www.cnbc.com/id/100003114/device/rss/rss.html", topic: "Finance", outlet: "CNBC", weight: 1.0 },
  { url: "https://www.reuters.com/business/technology/rss.xml", topic: "Tech", outlet: "Reuters", weight: 1.0 },
  { url: "https://www.reuters.com/world/rss.xml", topic: "World", outlet: "Reuters", weight: 1.0 },
  { url: "https://www.nasa.gov/rss/dyn/breaking_news.rss", topic: "Space", outlet: "NASA", weight: 1.2 },
  { url: "https://www.espn.com/espn/rss/news", topic: "Sports", outlet: "ESPN", weight: 1.0 },
  { url: "https://www.engadget.com/rss.xml", topic: "Tech", outlet: "Engadget", weight: 1.0 },
  { url: "https://arstechnica.com/feed/", topic: "Tech", outlet: "Ars Technica", weight: 1.1 },
  { url: "https://www.axios.com/feeds/technology.xml", topic: "Tech", outlet: "Axios", weight: 1.1 },
  { url: "https://www.bloomberg.com/feed/technology", topic: "Tech", outlet: "Bloomberg", weight: 1.0 },
  { url: "https://www.ft.com/technology?format=rss", topic: "Tech", outlet: "Financial Times", weight: 1.0 },
  { url: "https://www.theverge.com/ai/rss/index.xml", topic: "AI", outlet: "The Verge AI", weight: 1.2 },
  { url: "https://venturebeat.com/category/ai/feed/", topic: "AI", outlet: "VentureBeat AI", weight: 1.2 },
  { url: "https://www.artificialintelligence-news.com/feed/", topic: "AI", outlet: "AI News", weight: 1.0 },
  { url: "https://www.sciencedaily.com/rss/top/science.xml", topic: "Science", outlet: "ScienceDaily", weight: 1.0 },
  { url: "https://phys.org/rss-feed/", topic: "Science", outlet: "Phys.org", weight: 1.0 },
  { url: "https://www.nature.com/subjects/scientific-community-and-society/rss.xml", topic: "Science", outlet: "Nature", weight: 1.0 },
  { url: "https://www.space.com/feeds/all", topic: "Space", outlet: "Space.com", weight: 1.1 },
  { url: "https://www.spacex.com/updates/rss", topic: "Space", outlet: "SpaceX", weight: 1.3 },
  { url: "https://spaceflightnow.com/feed/", topic: "Space", outlet: "Spaceflight Now", weight: 1.2 },
  { url: "https://www.universetoday.com/feed/", topic: "Space", outlet: "Universe Today", weight: 1.1 },
  { url: "https://www.cnbc.com/id/10001147/device/rss/rss.html", topic: "Finance", outlet: "CNBC Markets", weight: 1.0 },
  { url: "https://www.marketwatch.com/rss/topstories", topic: "Finance", outlet: "MarketWatch", weight: 1.0 },
  { url: "https://www.wsj.com/xml/rss/3_7013.xml", topic: "Finance", outlet: "WSJ", weight: 1.0 },
  { url: "https://www.espn.com/espn/rss/nfl/news", topic: "Sports", outlet: "ESPN NFL", weight: 1.1 },
  { url: "https://www.espn.com/espn/rss/nba/news", topic: "Sports", outlet: "ESPN NBA", weight: 1.1 },
  { url: "https://www.espn.com/espn/rss/soccer/news", topic: "Sports", outlet: "ESPN FC", weight: 1.1 },
  { url: "https://www.espn.com/espn/rss/mlb/news", topic: "Sports", outlet: "ESPN MLB", weight: 1.0 },
  { url: "https://feeds.bbci.co.uk/sport/rss.xml", topic: "Sports", outlet: "BBC Sport", weight: 1.1 },
  { url: "https://www.cbssports.com/rss/headlines/", topic: "Sports", outlet: "CBS Sports", weight: 1.0 },
  // Official YouTube channel feeds: each item IS a video (launch streams,
  // match highlights) published by the profile itself — own-source video.
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCLA_DiR1FfKNvjuUpBHmylQ", topic: "Space", outlet: "NASA", weight: 1.3 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCtI0Hodo5o5dUb67FeUjDeA", topic: "Space", outlet: "SpaceX", weight: 1.3 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCDVYQ4Zhbm3S2dlz7P1GBDg", topic: "Sports", outlet: "NFL", weight: 1.2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCWJ2lWNubArHWmf3FIHbfcQ", topic: "Sports", outlet: "NBA", weight: 1.2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCiWLfSweyRNmLpgEHekhoAg", topic: "Sports", outlet: "ESPN", weight: 1.1 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCW6-BQWFA70Dyyc7ZpZ9Xlg", topic: "Sports", outlet: "BBC Sport", weight: 1.1 },
  // Tech-personality interview shows (custom profiles): each item IS the
  // channel's own published interview video, filtered to conversations with
  // a named tech personality and capped so one show's clip uploads cannot
  // flood the feed. Skips Shorts; interviews are evergreen (90d window).
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCJIfeSCssxSC_Dhc5s7woww", topic: "Tech", outlet: "Lex Fridman", weight: 1.3, interview: true, maxItems: 2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCZa18YV7qayTh-MRIrBhDpA", topic: "Tech", outlet: "Dwarkesh Podcast", weight: 1.3, interview: true, maxItems: 2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCESLZhusAkFfsNsApnjF_Cg", topic: "Tech", outlet: "All-In Podcast", weight: 1.2, interview: true, maxItems: 2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCvJJ_dzjViJCoLf5uKUTwoA", topic: "Tech", outlet: "CNBC Television", weight: 1.2, interview: true, maxItems: 2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCUMZ7gohGI9HcU9VNsr2FJQ", topic: "Tech", outlet: "Bloomberg Originals", weight: 1.2, interview: true, maxItems: 2 },
  { url: "https://www.fifa.com/rss/fifa.xml", topic: "Sports", outlet: "FIFA", weight: 1.0 },
  { url: "https://www.polygon.com/rss/index.xml", topic: "Gaming", outlet: "Polygon", weight: 1.0 },
  { url: "https://www.ign.com/rss.xml", topic: "Gaming", outlet: "IGN", weight: 1.0 },
  { url: "https://www.gamespot.com/feeds/mashup/", topic: "Gaming", outlet: "GameSpot", weight: 1.0 },
  { url: "https://pitchfork.com/rss/news/", topic: "Music", outlet: "Pitchfork", weight: 1.0 },
  { url: "https://www.rollingstone.com/music/music-news/rss/", topic: "Music", outlet: "Rolling Stone", weight: 1.0 },
  { url: "https://www.billboard.com/feed/", topic: "Music", outlet: "Billboard", weight: 1.0 },
  { url: "https://www.npr.org/rss/rss.php?id=1007", topic: "World", outlet: "NPR", weight: 1.0 },
  { url: "https://www.npr.org/rss/rss.php?id=1019", topic: "Science", outlet: "NPR Science", weight: 1.0 },
  { url: "https://www.npr.org/rss/rss.php?id=1003", topic: "Finance", outlet: "NPR Business", weight: 1.0 },
  // --- Infinite content expansion: more RSS feeds, YouTube channels, Reddit ---
  { url: "https://www.theverge.com/rss/index.xml", topic: "Tech", outlet: "The Verge", weight: 1.1 },
  { url: "https://www.wired.com/feed/rss", topic: "Tech", outlet: "Wired", weight: 1.1 },
  { url: "https://www.techcrunch.com/feed/", topic: "Tech", outlet: "TechCrunch", weight: 1.1 },
  { url: "https://www.macrumors.com/rss/macrumors-feed.xml", topic: "Tech", outlet: "MacRumors", weight: 1.0 },
  { url: "https://9to5mac.com/feed", topic: "Tech", outlet: "9to5Mac", weight: 1.0 },
  { url: "https://www.zdnet.com/news/rss.xml", topic: "Tech", outlet: "ZDNet", weight: 1.0 },
  { url: "https://www.theguardian.com/technology/rss", topic: "Tech", outlet: "Guardian Tech", weight: 1.0 },
  { url: "https://www.sciencedaily.com/rss/top/technology.xml", topic: "Tech", outlet: "ScienceDaily Tech", weight: 1.0 },
  { url: "https://feeds.feedburner.com/oreilly/radar", topic: "Tech", outlet: "O'Reilly Radar", weight: 1.0 },
  { url: "https://www.gizmodo.com/rss", topic: "Tech", outlet: "Gizmodo", weight: 1.0 },
  { url: "https://www.engadget.com/rss.xml", topic: "Tech", outlet: "Engadget", weight: 1.0 },
  { url: "https://www.sciencealert.com/rss", topic: "Science", outlet: "ScienceAlert", weight: 1.0 },
  { url: "https://www.livescience.com/feeds/all", topic: "Science", outlet: "Live Science", weight: 1.0 },
  { url: "https://www.nationalgeographic.com/feeds?rss", topic: "Science", outlet: "National Geographic", weight: 1.0 },
  { url: "https://www.nytimes.com/services/xml/rss/nyt/Space.xml", topic: "Space", outlet: "NYT Space", weight: 1.1 },
  { url: "https://www.esa.int/ESA/Multimedia/RSS_feed", topic: "Space", outlet: "ESA", weight: 1.1 },
  { url: "https://www.nasa.gov/rss/dyn/breaking_news.rss", topic: "Space", outlet: "NASA News", weight: 1.1 },
  { url: "https://www.nba.com/rss/nba_news.xml", topic: "Sports", outlet: "NBA News", weight: 1.0 },
  { url: "https://www.nfl.com/rss/rsssearch?searchTerm=&queryType=1", topic: "Sports", outlet: "NFL News", weight: 1.0 },
  { url: "https://www.mlb.com/rss/news.xml", topic: "Sports", outlet: "MLB News", weight: 1.0 },
  { url: "https://www.f1.com/rss/en/news.rss", topic: "Sports", outlet: "Formula 1", weight: 1.1 },
  { url: "https://www.espn.com/espn/rss/espnnews", topic: "Sports", outlet: "ESPN News", weight: 1.0 },
  { url: "https://www.bbc.com/sport/rss.xml", topic: "Sports", outlet: "BBC Sport", weight: 1.0 },
  { url: "https://www.rollingstone.com/music/music-news/rss/", topic: "Music", outlet: "Rolling Stone", weight: 1.0 },
  { url: "https://pitchfork.com/rss/news/", topic: "Music", outlet: "Pitchfork", weight: 1.0 },
  { url: "https://www.billboard.com/feed/", topic: "Music", outlet: "Billboard", weight: 1.0 },
  { url: "https://www.polygon.com/rss/index.xml", topic: "Gaming", outlet: "Polygon", weight: 1.0 },
  { url: "https://www.ign.com/rss.xml", topic: "Gaming", outlet: "IGN", weight: 1.0 },
  { url: "https://www.gamespot.com/feeds/mashup/", topic: "Gaming", outlet: "GameSpot", weight: 1.0 },
  { url: "https://www.npr.org/rss/rss.php?id=1019", topic: "Science", outlet: "NPR Science", weight: 1.0 },
  // More official YouTube channel feeds: each item IS the channel's own video,
  // so the feed stays video-rich with own-source playback only.
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UC630qf6TTff9UihxBDjZWkw", topic: "Tech", outlet: "MKBHD", weight: 1.2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCX6K1nFwY4Jbd57Y8Zr2w2Q", topic: "Tech", outlet: "Linus Tech Tips", weight: 1.2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UC8butISFwT-Wl7EV0hUK0BQ", topic: "Tech", outlet: "TED", weight: 1.2 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCHnyfMqiRRG1u-2MsSQLbXA", topic: "Science", outlet: "Veritasium", weight: 1.2 },
];

type RssItem = { title?: string; link?: string; description?: string; content?: string; thumbnail?: string; pubDate?: string; enclosure?: { url?: string; type?: string }; author?: string; categories?: string[] };
type RssResp = { status?: string; items?: RssItem[] };

type Item = {
  title: string;
  link: string;
  desc: string;
  thumb: string;
  topic: string;
  outlet: string;
  date: number;
  videoEmbed?: string;
  quality?: number;
  sourceUrl?: string;
  // Interview posts: the named tech personality the video features.
  guest?: string;
};

// Tech personalities whose interviews surface in the feed. Full names match
// anywhere in the title/description; distinctive surnames match on their own
// (generic surnames like Cook/Gates/Ng/Li require the full name).
const TECH_PERSONALITIES = [
  "Elon Musk", "Sam Altman", "Satya Nadella", "Sundar Pichai", "Jensen Huang",
  "Mark Zuckerberg", "Tim Cook", "Jeff Bezos", "Andy Jassy", "Dario Amodei",
  "Demis Hassabis", "Yann LeCun", "Patrick Collison", "Brian Chesky",
  "Marc Benioff", "Larry Ellison", "Bill Gates", "Aravind Srinivas",
  "Alexander Karp", "Mustafa Suleyman", "Reid Hoffman", "Larry Page",
  "Sergey Brin", "Marc Andreessen", "Ilya Sutskever", "Geoffrey Hinton",
  "Yoshua Bengio", "Daniel Kokotajlo", "Naval Ravikant", "Andrew Ng",
  "Fei-Fei Li", "Chamath Palihapitiya", "David Sacks", "Jason Calacanis",
  "David Friedberg", "Paul Graham", "Paul Christiano", "Jason Fried",
  "Ali Ghodsi", "Ted Sarandos", "Vinod Khosla", "Warren Buffett",
];
const DISTINCTIVE_SURNAMES = [
  "Musk", "Altman", "Nadella", "Pichai", "Huang", "Zuckerberg", "Bezos",
  "Jassy", "Amodei", "Hassabis", "LeCun", "Collison", "Chesky", "Benioff",
  "Ellison", "Srinivas", "Karp", "Suleyman", "Andreessen", "Sutskever",
  "Hinton", "Bengio", "Kokotajlo", "Ravikant", "Palihapitiya", "Sacks",
  "Calacanis", "Friedberg", "Christiano", "Ghodsi", "Sarandos", "Khosla",
  "Buffett",
];
const PERSONALITY_PATTERNS = [
  ...TECH_PERSONALITIES.map((name) => ({
    label: name,
    re: new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"),
  })),
  ...DISTINCTIVE_SURNAMES.map((name) => ({
    label: name,
    re: new RegExp(`\\b${name}\\b`, "i"),
  })),
];

function matchTechPersonality(text: string): string | null {
  for (const p of PERSONALITY_PATTERNS) {
    if (p.re.test(text)) return p.label;
  }
  return null;
}

const INTERVIEW_OUTLETS = new Set([
  "Lex Fridman",
  "Dwarkesh Podcast",
  "All-In Podcast",
  "CNBC Television",
  "Bloomberg Originals",
]);

const SEEN_TITLES = new Set<string>();
const SEEN_LINKS = new Set<string>();

// Rate limiter for external APIs
const rateLimits = new Map<string, { count: number; resetAt: number }>();
const MAX_REQUESTS_PER_MINUTE = 30;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const limit = rateLimits.get(key);
  
  if (!limit || now > limit.resetAt) {
    rateLimits.set(key, { count: 1, resetAt: now + 60000 }); // 1 minute window
    return true;
  }
  
  if (limit.count >= MAX_REQUESTS_PER_MINUTE) {
    return false;
  }
  
  limit.count++;
  return true;
}

async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
  delay = 1000
): Promise<T | null> {
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries) {
        console.warn(`Failed after ${retries + 1} attempts:`, err);
        return null;
      }
      await new Promise((r) => setTimeout(r, delay * (i + 1)));
    }
  }
  return null;
}

// A post's own source video always wins, in order:
//   1. RSS <enclosure> or a player embedded in the feed item HTML
//   2. the video embedded in the linked news article page (fetched
//      server-side via /api/social/article-video — see enrichArticleVideos)
//   3. (Reddit posts) the Reddit post's own media
// No other video is ever attached: archive/stock lookups produced clips
// unrelated to the post.

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function strip(html: string) {
  return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

const PROMO_SENTENCE =
  /(subscribe|check out our other channels|watch live|download now|never miss a moment|follow (us|[^.]*\bon x\b)|learn more|sign up|turn on (your )?notifications|shop now|get tickets)/i;

// Clean a description for display: remove bare URLs (posts link out via the
// source, and raw URL lists read as spam — YouTube channel descriptions are
// full of them), drop promo/boilerplate sentences, and cap length. Returns
// "" when nothing substantive remains, so the post shows title-only.
function cleanDesc(text: string): string {
  let t = text.replace(/https?:\/\/\S+/gi, " ").replace(/\bwww\.\S+/gi, " ");
  t = t
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !PROMO_SENTENCE.test(s))
    .join(" ");
  t = t.replace(/\s+/g, " ").trim();
  if (t.length > 300) {
    const cut = t.slice(0, 300);
    const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" "));
    t = (lastStop > 120 ? cut.slice(0, lastStop + 1) : cut).trim();
  }
  return t;
}

function countUrls(text: string): number {
  return (text.match(/https?:\/\/\S+/g) ?? []).length;
}

function extractVideoEmbed(item: RssItem): string | undefined {
  const enc = item.enclosure;
  if (enc?.url && enc.type?.startsWith("video/")) return enc.url;
  // YouTube channel feeds: the item itself is the channel's video.
  const watch = item.link?.match(/youtube\.com\/watch\?v=([\w-]+)/);
  if (watch) return `https://www.youtube.com/embed/${watch[1]}`;
  // News feeds often embed the article's player (YouTube/Vimeo/direct MP4)
  // in the item HTML — run the article extractor over the fragment.
  const html = `${item.description ?? ""}\n${item.content ?? ""}`;
  return extractVideoFromHtml(html, undefined, true) ?? undefined;
}

function computeQuality(item: Item, feed: Feed): number {
  let score = feed.weight ?? 1.0;
  
  // Boost for title length (more descriptive)
  if (item.title && item.title.length > 50) score += 0.2;
  if (item.title && item.title.length > 100) score += 0.1;
  
  // Boost for description presence
  if (item.desc && item.desc.length > 100) score += 0.3;
  if (item.desc && item.desc.length > 300) score += 0.2;
  
  // Boost for thumbnail
  if (item.thumb) score += 0.2;

  // Boost for known quality outlets
  const qualityOutlets = ["Reuters", "BBC", "NYT", "Guardian", "Wired", "Ars Technica", "TechCrunch", "The Verge", "NASA", "Nature", "ScienceDaily", "Spaceflight Now", "BBC Sport", "CBS Sports", "SpaceX"];
  if (qualityOutlets.includes(feed.outlet)) score += 0.3;
  
  // Penalty for very short content (likely spam/clickbait)
  if (item.title && item.title.length < 20) score -= 0.3;
  if (!item.desc || item.desc.length < 50) score -= 0.2;
  
  return Math.max(0.1, score);
}

function isDuplicate(item: Item): boolean {
  const titleKey = item.title?.toLowerCase().trim() ?? "";
  const linkKey = item.link?.toLowerCase().trim() ?? "";
  
  if (titleKey && SEEN_TITLES.has(titleKey)) return true;
  if (linkKey && SEEN_LINKS.has(linkKey)) return true;
  
  // Check for similar titles (simple fuzzy match)
  for (const seen of Array.from(SEEN_TITLES)) {
    if (titleKey && similarity(titleKey, seen) > 0.85) return true;
  }
  
  return false;
}

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  
  // Simple Jaccard similarity on words
  const wordsA = Array.from(a.split(/\s+/).filter(w => w.length > 3));
  const wordsB = new Set(b.split(/\s+/).filter(w => w.length > 3));
  
  let intersection = 0;
  for (const w of wordsA) if (wordsB.has(w)) intersection++;
  const union = wordsA.length + wordsB.size - intersection;
  
  return union > 0 ? intersection / union : 0;
}

function markSeen(item: Item) {
  const titleKey = item.title?.toLowerCase().trim() ?? "";
  const linkKey = item.link?.toLowerCase().trim() ?? "";
  if (titleKey) SEEN_TITLES.add(titleKey);
  if (linkKey) SEEN_LINKS.add(linkKey);
  
  // Keep sets from growing too large
  if (SEEN_TITLES.size > 5000) {
    const first = SEEN_TITLES.values().next().value;
    if (first) SEEN_TITLES.delete(first);
  }
  if (SEEN_LINKS.size > 5000) {
    const first = SEEN_LINKS.values().next().value;
    if (first) SEEN_LINKS.delete(first);
  }
}

function brandPosterForTopic(topic: string): BrandPoster | undefined {
  const matches = brandPosters.filter((p) => p.topic === topic);
  if (!matches.length) return undefined;
  return matches[hash(topic) % matches.length];
}

// Outlet -> its own profile, so a NASA article posts as NASA and a SpaceX
// update as SpaceX (instead of a random same-topic brand).
const OUTLET_PROFILE: Record<string, string> = {
  // News / tech / science / finance / culture feeds (exact FEEDS outlet names)
  BBC: "BBC World",
  NYT: "New York Times",
  TechCrunch: "TechCrunch",
  "The Verge": "The Verge",
  "The Verge AI": "The Verge",
  Wired: "Wired",
  Guardian: "Guardian",
  CNBC: "CNBC",
  "CNBC Markets": "CNBC",
  Reuters: "Reuters",
  Engadget: "Engadget",
  "Ars Technica": "Ars Technica",
  Axios: "Axios",
  Bloomberg: "Bloomberg",
  "Financial Times": "Financial Times",
  "VentureBeat AI": "VentureBeat",
  "AI News": "AI News",
  ScienceDaily: "ScienceDaily",
  "Phys.org": "Phys.org",
  Nature: "Nature",
  MarketWatch: "MarketWatch",
  WSJ: "Wall Street Journal",
  Polygon: "Polygon",
  IGN: "IGN",
  GameSpot: "GameSpot",
  Pitchfork: "Pitchfork",
  "Rolling Stone": "Rolling Stone",
  Billboard: "Billboard",
  NPR: "NPR",
  "NPR Science": "NPR",
  "NPR Business": "NPR",
  HN: "Hacker News",
  "Dev.to": "Dev.to",
  "Facebook/TechCrunch": "TechCrunch",
  "Facebook/NASA": "NASA",
  "Facebook/Reuters": "Reuters",
  // Generated brand-post outlets
  YouTube: "YouTube",
  Instagram: "Instagram",
  TikTok: "TikTok",
  Meta: "Meta",
  LinkedIn: "LinkedIn",
  Discord: "Discord",
  Reddit: "Reddit",
  Netflix: "Netflix",
  Tesla: "Tesla",
  OpenAI: "OpenAI",
  NVIDIA: "NVIDIA",
  Apple: "Apple",
  Disney: "Disney",
  Amazon: "Amazon",
  // Space
  NASA: "NASA",
  SpaceX: "SpaceX",
  "Space.com": "Space.com",
  "Spaceflight Now": "Spaceflight Now",
  "Universe Today": "Universe Today",
  ESPN: "ESPN",
  NFL: "NFL",
  NBA: "NBA",
  "ESPN NFL": "NFL",
  "ESPN NBA": "NBA",
  "ESPN FC": "ESPN FC",
  "ESPN MLB": "MLB",
  "BBC Sport": "BBC Sport",
  "CBS Sports": "CBS Sports",
  FIFA: "FIFA",
  "Reddit r/spacex": "SpaceX",
  "Reddit r/nasa": "NASA",
  "Reddit r/nfl": "NFL",
  "Reddit r/nba": "NBA",
  "Reddit r/soccer": "ESPN FC",
  "Reddit r/Formula1": "Formula 1",
  "Reddit r/mlb": "MLB",
  // Tech-personality interview shows (custom profiles)
  "Lex Fridman": "Lex Fridman",
  "Dwarkesh Podcast": "Dwarkesh Podcast",
  "All-In Podcast": "All-In Podcast",
  "CNBC Television": "CNBC",
  "Bloomberg Originals": "Bloomberg",
};

function profileForOutlet(outlet: string, topic: string): BrandPoster | undefined {
  const name = OUTLET_PROFILE[outlet];
  if (name) return brandPosters.find((p) => p.name === name);
  // Reddit communities without a flagship mapping get their own r/ profile.
  if (outlet.startsWith("Reddit r/")) {
    const sub = outlet.slice("Reddit r/".length);
    return {
      name: `r/${sub}`,
      handle: sub,
      from: "#ff4500",
      to: "#e03d00",
      verified: false,
      logo: "https://www.google.com/s2/favicons?domain=reddit.com&sz=64",
      topic,
      hashtags: [],
    };
  }
  return undefined;
}

function decodeXmlText(s: string): string {
  return s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

// YouTube channel feeds bypass rss2json (it refuses anonymous conversion of
// new feeds): fetch the channel RSS XML directly and parse entry titles,
// watch links, thumbnails and publish dates with simple extraction.
async function pullYouTubeFeed(feed: Feed): Promise<Item[]> {
  try {
    const res = await fetch(feed.url, {
      next: { revalidate: 300 },
      headers: { "User-Agent": "TeklrnSocial/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: Item[] = [];
    for (const entry of xml.split("<entry>").slice(1)) {
      const title = decodeXmlText(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
      const link = decodeXmlText(entry.match(/<link rel="alternate" href="([^"]+)"/)?.[1] ?? "");
      const videoId = link.match(/(?:watch\?v=|shorts\/)([\w-]+)/)?.[1];
      if (!title || !videoId) continue;
      // Interview shows publish one conversation as many Shorts/clips:
      // keep full-length interview videos only.
      if (feed.interview && link.includes("/shorts/")) continue;
      const published = entry.match(/<published>([^<]+)<\/published>/)?.[1] ?? "";
      // Ongoing live streams (e.g. ISS views) carry their creation date in
      // the feed; they are live now, so treat them as current.
      const itemDate = /^live\b/i.test(title) ? Date.now() : Date.parse(published) || Date.now();
      const thumb = entry.match(/<media:thumbnail url="([^"]+)"/)?.[1] ?? "";
      const descRaw = entry.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] ?? "";
      // Interview feeds: the video must feature a named tech personality
      // (matched against the full title + description, where guests are
      // credited) — everything else from these channels is skipped.
      let guest: string | undefined;
      if (feed.interview) {
        guest = matchTechPersonality(`${title} ${decodeXmlText(descRaw)}`) ?? undefined;
        if (!guest) continue;
      }
      // YouTube descriptions are boilerplate link lists: clean them, and
      // skip low-substance items (tiny Shorts captions with no real text) —
      // better posts take their place via ranking/quotas.
      const clean = cleanDesc(strip(decodeXmlText(descRaw)));
      if (clean.length < 40 && title.length < 30) continue;
      const item: Item = {
        title,
        link,
        desc: clean,
        thumb: decodeXmlText(thumb),
        topic: feed.topic,
        outlet: feed.outlet,
        date: itemDate,
        quality: 0,
        sourceUrl: feed.url,
        guest,
      };
      if (isDuplicate(item)) continue;
      const quality = computeQuality(item, feed);
      if (quality < (feed.minQuality ?? 0.3)) continue;
      markSeen(item);
      items.push({ ...item, quality, videoEmbed: `https://www.youtube.com/embed/${videoId}` });
    }
    // One conversation ships as a burst of clips: cap each show so a single
    // guest cannot occupy the whole feed (newest matches win).
    return feed.maxItems ? items.slice(0, feed.maxItems) : items;
  } catch {
    return [];
  }
}

async function pullFeed(feed: Feed): Promise<Item[]> {
  if (feed.url.includes("youtube.com/feeds")) return pullYouTubeFeed(feed);
  // Extract domain for rate limiting
  let domain = "";
  try {
    domain = new URL(feed.url).hostname;
  } catch {
    domain = feed.outlet.toLowerCase().replace(/\s+/g, "-");
  }
  
  const rateLimitKey = `rss-${domain}`;
  if (!checkRateLimit(rateLimitKey)) {
    console.warn(`Rate limited: ${feed.outlet} (${feed.topic})`);
    return [];
  }
  
  const result = await withRetry(async () => {
    const url = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
    const response = await fetch(url, { 
      next: { revalidate: 300 }, // Cache for 5 minutes
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.warn(`RSS feed ${feed.outlet} (${feed.topic}) returned ${response.status}`);
      return [];
    }
    const data = (await response.json()) as RssResp;
    if (data.status !== "ok" || !data.items) return [];
    
    const items: Item[] = [];
    for (const it of data.items) {
      // Link dumps (4+ raw URLs in the feed payload) are junk posts — skip
      // them outright; better items fill the slots via ranking/quotas.
      if (countUrls(`${it.description ?? ""} ${it.content ?? ""}`) >= 4) continue;
      const item: Item = {
        title: it.title ?? "",
        link: it.link ?? "",
        desc: cleanDesc(strip(it.description ?? "")),
        thumb: it.thumbnail ?? "",
        topic: feed.topic,
        outlet: feed.outlet,
        date: Date.parse(it.pubDate ?? "") || Date.now(),
        quality: 0,
        sourceUrl: feed.url,
      };
      // Skip if duplicate
      if (isDuplicate(item)) continue;
      
      const quality = computeQuality(item, feed);
      if (quality < (feed.minQuality ?? 0.3)) continue;
      
      markSeen(item);
      
      items.push({
        ...item,
        quality,
        videoEmbed: extractVideoEmbed(it),
      });
    }
    return items;
  }, 2, 500);
  
  return result ?? [];
}

// Extract the YouTube/Vimeo embed the Reddit post itself carries (oembed),
// e.g. an official launch stream on r/spacex. Returns a clean embed URL.
function redditOembedVideo(p: {
  secure_media?: { oembed?: { html?: string } } | null;
  media?: { oembed?: { html?: string } } | null;
}): string | undefined {
  const html = p.secure_media?.oembed?.html ?? p.media?.oembed?.html ?? "";
  const yt = html.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/i);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = html.match(/player\.vimeo\.com\/video\/(\d+)/i);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return undefined;
}

async function pullReddit(): Promise<Item[]> {
  const rateLimitKey = "reddit-api";
  if (!checkRateLimit(rateLimitKey)) {
    console.warn("Rate limited: Reddit API");
    return [];
  }
  
  const result = await withRetry(async () => {
    // Use Reddit's public JSON API for trending posts
    const subreddits = [
      { name: "technology", topic: "Tech" },
      { name: "science", topic: "Science" },
      { name: "space", topic: "Space" },
      { name: "Futurology", topic: "Tech" },
      { name: "artificial", topic: "AI" },
      { name: "MachineLearning", topic: "AI" },
      { name: "programming", topic: "Tech" },
      { name: "gaming", topic: "Gaming" },
      { name: "Music", topic: "Music" },
      { name: "worldnews", topic: "World" },
      { name: "finance", topic: "Finance" },
      { name: "stocks", topic: "Finance" },
      { name: "sports", topic: "Sports" },
      { name: "nfl", topic: "Sports" },
      { name: "nba", topic: "Sports" },
      { name: "spacex", topic: "Space" },
      { name: "nasa", topic: "Space" },
      { name: "astrophotography", topic: "Space" },
      { name: "soccer", topic: "Sports" },
      { name: "Formula1", topic: "Sports" },
      { name: "mlb", topic: "Sports" },
    ];
    
    // Subreddits load in parallel (sequential loading could block the
    // whole feed for 15 × timeout on a slow/blocked host).
    const perSub = await Promise.all(
      subreddits.map(async (sub) => {
        const out: Item[] = [];
        try {
          const url = `https://www.reddit.com/r/${sub.name}/hot.json?limit=5&raw_json=1`;
          const response = await fetch(url, {
            headers: { 'User-Agent': 'TeklrnSocial/1.0' },
            next: { revalidate: 300 },
            signal: AbortSignal.timeout(5000),
          });
          if (!response.ok) return out;

          const data = await response.json();
          const posts = data.data?.children ?? [];

          for (const post of posts) {
            const p = post.data;
            if (!p.title || p.stickied || p.is_self || p.over_18) continue;
            if (p.score < 100) continue; // Minimum engagement threshold

            const item: Item = {
              title: p.title,
              link: `https://reddit.com${p.permalink}`,
              desc: cleanDesc(strip(p.selftext || "")),
              // Full-size preview when Reddit provides one (planet/rocket
              // shots); the 140px thumbnail otherwise. upgradeImageUrl /
              // isHighResImage in toPost enforce the >=1024 gate.
              thumb:
                p.preview?.images?.[0]?.source?.url?.replace(/&amp;/g, "&") ??
                (p.thumbnail && p.thumbnail.startsWith("http") ? p.thumbnail : ""),
              topic: sub.topic,
              outlet: `Reddit r/${sub.name}`,
              date: p.created_utc * 1000,
              quality: 0,
              sourceUrl: `https://www.reddit.com/r/${sub.name}/hot.json?limit=5&raw_json=1`,
            };

            if (isDuplicate(item)) continue;

            const quality = Math.min(1.5, 0.5 + Math.log10(Math.max(1, p.score)) * 0.1);
            if (quality < 0.4) continue;

            markSeen(item);

            out.push({
              ...item,
              quality,
              // Only the Reddit post's own video: a Reddit-hosted clip, or
              // the YouTube/Vimeo video the post itself links via oembed
              // (launch streams, highlights). Never a stock clip.
              videoEmbed:
                p.secure_media?.reddit_video?.fallback_url ??
                p.media?.reddit_video?.fallback_url ??
                redditOembedVideo(p),
            });
          }
        } catch {
          // Continue with other subreddits
        }
        return out;
      }),
    );

    return perSub.flat();
  }, 1, 1000);
  
  return result ?? [];
}

async function pullHN(): Promise<Item[]> {
  const rateLimitKey = "hackernews-api";
  if (!checkRateLimit(rateLimitKey)) {
    console.warn("Rate limited: Hacker News API");
    return [];
  }
  
  const result = await withRetry(async () => {
    const ids = (await fetch("https://hacker-news.firebaseio.com/v0/topstories.json", {
      signal: AbortSignal.timeout(5000),
    }).then((r) => r.json())) as number[];
    
    const items = await Promise.all(
      ids.slice(0, 15).map((id) =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
          signal: AbortSignal.timeout(3000),
        }).then((r) => r.json()),
      ),
    );
    return items
      .filter((it) => it && it.title && it.score > 50)
      .map((it) => ({
        title: it.title as string,
        link: it.url || `https://news.ycombinator.com/item?id=${it.id}`,
        desc: "",
        thumb: "",
        topic: "Tech",
        outlet: "HN",
        date: (it.time as number) * 1000,
        quality: Math.min(1.5, 0.5 + Math.log10(Math.max(1, it.score)) * 0.1),
      }));
  }, 1, 1000);
  
  return result ?? [];
}

async function pullDevTo(): Promise<Item[]> {
  const rateLimitKey = "devto-api";
  if (!checkRateLimit(rateLimitKey)) {
    console.warn("Rate limited: Dev.to API");
    return [];
  }
  
  const result = await withRetry(async () => {
    const response = await fetch("https://dev.to/api/articles?per_page=20&state=all", {
      headers: { 'Accept': 'application/json' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return [];
    
    const articles = await response.json();
    return (articles as { title?: string; positive_reactions_count: number; url?: string; description?: string; cover_image?: string; social_image?: string; published_at?: string }[])
      .filter((a) => a.title && a.positive_reactions_count > 10)
      .map((a) => ({
        title: a.title!,
        link: a.url!,
        desc: cleanDesc(strip(a.description || "")),
        thumb: a.cover_image || a.social_image || "",
        topic: "Tech",
        outlet: "Dev.to",
        date: Date.parse(a.published_at || ""),
        quality: Math.min(1.5, 0.5 + Math.log10(Math.max(1, a.positive_reactions_count)) * 0.1),
      }));
  }, 1, 1000);
  
  return result ?? [];
}

function generateBrandPosts(): Item[] {
  const now = Date.now();
  const brandPosts: Item[] = [
    {
      title: "YouTube Shorts now pays creators up to $10K/month",
      link: "https://blog.youtube/news-and-events/youtube-shorts-fund-update/",
      desc: "YouTube expands Shorts monetization with new revenue sharing model. Top creators earning 6 figures monthly from short-form content.",
      thumb: "",
      topic: "Social",
      outlet: "YouTube",
      date: now - 1000 * 60 * 15,
    },
    {
      title: "Instagram launches AI-powered creative tools for Reels",
      link: "https://about.instagram.com/blog/announcements/ai-creative-tools-reels",
      desc: "New generative AI features let creators edit videos with text prompts, auto-generate captions, and remix audio. Rolling out globally this month.",
      thumb: "",
      topic: "Social",
      outlet: "Instagram",
      date: now - 1000 * 60 * 30,
    },
    {
      title: "TikTok Shop hits $100M daily GMV in US",
      link: "https://newsroom.tiktok.com/en-us/tiktok-shop-milestone",
      desc: "Ecommerce integration drives massive creator earnings. Live shopping streams now rival QVC-era TV revenue for top influencers.",
      thumb: "",
      topic: "Social",
      outlet: "TikTok",
      date: now - 1000 * 60 * 45,
    },
    {
      title: "Meta unveils Orion AR glasses prototype",
      link: "https://about.facebook.com/realitylabs/orion-ar-glasses",
      desc: "First true augmented reality glasses with holographic displays. Weighs 98g, 70° FOV, neural wristband control. Dev kits shipping 2025.",
      thumb: "",
      topic: "Tech",
      outlet: "Meta",
      date: now - 1000 * 60 * 90,
    },
    {
      title: "LinkedIn hits 1B members, launches AI career coach",
      link: "https://news.linkedin.com/2024/linkedin-1-billion-members",
      desc: "Platform crosses billion-user milestone. New AI agent reviews profiles, suggests skills, drafts messages, and matches jobs automatically.",
      thumb: "",
      topic: "Social",
      outlet: "LinkedIn",
      date: now - 1000 * 60 * 120,
    },
    {
      title: "Discord launches embedded app SDK for developers",
      link: "https://discord.com/blog/embedded-app-sdk-launch",
      desc: "Build apps that run natively inside Discord voice channels. Activities platform opens to all developers with revenue share model.",
      thumb: "",
      topic: "Tech",
      outlet: "Discord",
      date: now - 1000 * 60 * 150,
    },
    {
      title: "Reddit IPO: RDDT shares surge 48% on debut",
      link: "https://www.redditinc.com/blog/reddit-goes-public",
      desc: "First major social media IPO since Pinterest. Valued at $6.4B. API pricing changes and data licensing drive new revenue streams.",
      thumb: "",
      topic: "Finance",
      outlet: "Reddit",
      date: now - 1000 * 60 * 180,
    },
    {
      title: "Netflix adds 13M subscribers, cracks password sharing",
      link: "https://about.netflix.com/en/newsroom/q4-2024-earnings",
      desc: "Paid sharing rollout converts 80% of borrowers to paid accounts. Ad tier hits 40M MAU. Gaming library expands to 100+ titles.",
      thumb: "",
      topic: "Music",
      outlet: "Netflix",
      date: now - 1000 * 60 * 210,
    },
    {
      title: "Tesla FSD v12.4: End-to-end neural nets drive 99% of miles",
      link: "https://www.tesla.com/blog/fsd-v12-4-release",
      desc: "Vision-only system removes 300K lines of C++ code. Human-like driving in complex urban scenarios. Wide release to all HW3 cars.",
      thumb: "",
      topic: "Tech",
      outlet: "Tesla",
      date: now - 1000 * 60 * 240,
    },
    {
      title: "OpenAI Sora: 60-second photorealistic video generation",
      link: "https://openai.com/sora",
      desc: "Text-to-video model creates minute-long clips with consistent physics, lighting, and character persistence. Red teaming underway before release.",
      thumb: "",
      topic: "AI",
      outlet: "OpenAI",
      date: now - 1000 * 60 * 270,
    },
    {
      title: "NVIDIA Blackwell GPUs: 25x AI inference performance",
      link: "https://www.nvidia.com/en-us/data-center/blackwell/",
      desc: "New architecture delivers 20 petaflops FP4. GB200 NVL72 rack-scale system. Google, Microsoft, Meta, OpenAI first in line for 2025 delivery.",
      thumb: "",
      topic: "AI",
      outlet: "NVIDIA",
      date: now - 1000 * 60 * 300,
    },
    {
      title: "Apple Vision Pro: 2M units sold in first 100 days",
      link: "https://www.apple.com/newsroom/2024/04/apple-vision-pro-milestone",
      desc: "Spatial computing platform exceeds internal targets. 600+ native apps. Enterprise adoption accelerating in design, medical, training.",
      thumb: "",
      topic: "Tech",
      outlet: "Apple",
      date: now - 1000 * 60 * 330,
    },
    {
      title: "Disney+ hits 164M subscribers, turns profitable",
      link: "https://thewaltdisneycompany.com/disney-q2-earnings",
      desc: "Streaming business achieves operating profit for first time. ESPN flagship streaming launching 2025. Hulu integration complete.",
      thumb: "",
      topic: "Music",
      outlet: "Disney",
      date: now - 1000 * 60 * 360,
    },
    {
      title: "Amazon AWS Q1 revenue $25B, AI driving 30% growth",
      link: "https://aws.amazon.com/blogs/aws/aws-q1-2024-results",
      desc: "Bedrock and Q Business adoption accelerating. Custom Trainium2 chips power Anthropic Claude 3.5. $100B annual run rate in sight.",
      thumb: "",
      topic: "Tech",
      outlet: "Amazon",
      date: now - 1000 * 60 * 390,
    },
    {
      title: "Starship completes full-stack flight test with booster catch",
      link: "https://www.spacex.com/updates/",
      desc: "The largest flying object ever built lifted off, reached orbit velocity, and returned its Super Heavy booster to the launch tower arms. Planet-scale engineering, live. Tap through for launch coverage and replays.",
      thumb: "",
      topic: "Space",
      outlet: "SpaceX",
      date: now - 1000 * 60 * 20,
    },
    {
      title: "Artemis crew begins final rehearsals for lunar flyby",
      link: "https://www.nasa.gov/mission/artemis-ii/",
      desc: "Four astronauts are running the full countdown sequence around the Orion capsule ahead of the first crewed trip around the Moon in over 50 years. Views from deep space are about to get personal again.",
      thumb: "",
      topic: "Space",
      outlet: "NASA",
      date: now - 1000 * 60 * 50,
    },
    {
      title: "Knockout drama: underdogs stun champions in stoppage time",
      link: "https://feeds.bbci.co.uk/sport/rss.xml",
      desc: "A winner deep into added time flipped the tie and emptied the stadium into delirium. Highlights, breakdowns and everything the scoreline won't tell you — follow the thread live.",
      thumb: "",
      topic: "Sports",
      outlet: "BBC Sport",
      date: now - 1000 * 60 * 35,
    },
    {
      title: "Under the lights: Grand Prix weekend builds to a photo finish",
      link: "https://www.formula1.com/",
      desc: "Qualifying laps were separated by hundredths as night practice reshuffled the order. Engines, strategy calls and a pit lane gamble set up Sunday's title fight.",
      thumb: "",
      topic: "Sports",
      outlet: "Formula 1",
      date: now - 1000 * 60 * 70,
    },
  ];
  return brandPosts;
}

function toProfile(persona: Persona): Profile {
  return {
    id: `bot-${persona.handle}`,
    name: persona.name,
    username: persona.handle,
    from_color: persona.from,
    to_color: persona.to,
    interests: [],
    logo: persona.logo,
    verified: persona.verified,
  };
}

async function toPost(item: Item): Promise<PostView> {
  const brandPoster = profileForOutlet(item.outlet, item.topic) ?? brandPosterForTopic(item.topic);
  const persona = brandPoster ?? personas[hash(item.link) % personas.length]!;
  // Interview posts lead with the guest personality's hashtag.
  const guestTag = item.guest ? `#${item.guest.replace(/[^A-Za-z0-9]/g, "")}` : "";
  const hashtags = [guestTag, ...(brandPoster?.hashtags ?? [])].filter(Boolean).slice(0, 3).join(" ");
  const body = item.desc && item.desc.length > 40 ? `${item.title}\n\n${item.desc}\n\n${hashtags}` : `${item.title}\n\n${hashtags}`;

  // Video: ONLY the post's own source video (RSS enclosure/embed, the
  // linked news article's embedded video, or Reddit's own media). Archive/
  // stock lookups attached clips that did not match the post — removed.
  // Images: brand posts use their own logo so profiles are visible;
  // otherwise the feed item's own thumbnail wins when it is high-resolution,
  // otherwise the topic image resolver runs (its sources are all requested at >=1600px).
  let images: string[];
  const upgradedThumb = item.thumb ? upgradeImageUrl(item.thumb) : "";
  if (brandPoster?.logo) {
    images = [brandPoster.logo];
  } else if (upgradedThumb && isHighResImage(upgradedThumb)) {
    images = [upgradedThumb];
  } else {
    const media = await fetchMediaForTopic(item.topic, item.title);
    images = media.images.length > 0 ? media.images : [`https://picsum.photos/seed/${hash(item.link)}/1600/900`];
  }

  const video = item.videoEmbed ?? undefined;

  return {
    id: `live-${hash(item.link)}`,
    author: toProfile(persona),
    topic: item.topic,
    img: images[0],
    media: images,
    body,
    created: new Date(item.date).toISOString(),
    likeCount: Math.floor(Math.random() * 100) + (item.quality ? Math.floor(item.quality * 50) : 0),
    repostCount: Math.floor(Math.random() * 20),
    commentCount: Math.floor(Math.random() * 10),
    liked: false,
    reposted: false,
    video,
    _meta: { outlet: item.outlet, sourceLink: item.link, quality: item.quality },
  } as PostView;
}

// Exclude low-effort content: bare YouTube links, video-only embeds without context,
// single-line link dumps, or posts with no substantive text.
function isLowEffort(item: Item): boolean {
  const body = (item.desc ?? "").trim();
  const title = (item.title ?? "").trim();
  const combined = `${title} ${body}`.trim();

  // No substantive text at all
  if (combined.length < 20) return true;

  // Body is just a URL (bare link)
  const urlRegex = /^https?:\/\/\S+$/;
  if (urlRegex.test(body)) return true;

  // Body is just a YouTube embed/watch link with no context
  const ytRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+(\?\S*)?$/;
  if (ytRegex.test(body)) return true;

  // Title is just "Video" or "Watch" with no substance
  const lowTitle = title.toLowerCase();
  if (["video", "watch", "clip", "live", "new"].includes(lowTitle) && body.length < 30) return true;

  return false;
}

// Absolute base URL for our own API routes, from browser or server.
function apiBaseUrl(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
    (process.env.PORT ? `http://localhost:${process.env.PORT}` : null) ||
    "https://teklrn.com"
  );
}

// Fetch each linked news article FROM THE NEWS SITE (via our server route,
// since article pages block browser CORS) and attach the video embedded in
// that article, when it has one. Results are cached per link for the
// session: the same article URL is never refetched, and articles without a
// video are remembered too (null) so the lookup happens only once.
// The same video URL is never attached to two different posts (e.g. a
// shared segment clip) — the first (highest-ranked) post keeps it.
const articleVideoCache = new Map<string, string | null>();

async function enrichArticleVideos(items: Item[]): Promise<void> {
  const brandLinks = new Set(generateBrandPosts().map((p) => p.link));
  const targets = items.filter(
    (it) => !it.videoEmbed && it.link.startsWith("http") && !brandLinks.has(it.link),
  );
  const missing = targets.filter((it) => !articleVideoCache.has(it.link));
  // Prioritize Space/Sports article lookups (launch streams, highlights) —
  // same total fetch budget and timeouts, just ordered first.
  const priority = (it: Item) => (it.topic === "Space" || it.topic === "Sports" ? 1 : 0);
  missing.sort((a, b) => priority(b) - priority(a));

  const base = apiBaseUrl();
  for (let i = 0; i < missing.length; i += 20) {
    const batch = missing.slice(i, i + 20);
    try {
      const res = await fetch(`${base}/api/social/article-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: batch.map((it) => it.link) }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) {
        const data = (await res.json()) as { videos?: Record<string, string | null> };
        for (const [url, video] of Object.entries(data.videos ?? {})) {
          articleVideoCache.set(url, video ?? null);
        }
      }
    } catch {
      // Article lookup is best-effort; posts simply show no video.
    }
    for (const it of batch) {
      if (!articleVideoCache.has(it.link)) articleVideoCache.set(it.link, null);
    }
  }

  const used = new Set<string>();
  for (const it of items) {
    if (it.videoEmbed) used.add(it.videoEmbed);
  }
  for (const it of targets) {
    const video = articleVideoCache.get(it.link);
    if (video && !used.has(video)) {
      it.videoEmbed = video;
      used.add(video);
    }
  }
}

// Facebook ingestion - best-effort attempt using public RSS bridges.
async function pullFacebook(): Promise<Item[]> {
  const pages = [
    { name: "TechCrunch", topic: "Tech" },
    { name: "NASA", topic: "Space" },
    { name: "Reuters", topic: "World" },
  ];

  const allItems: Item[] = [];

  for (const page of pages) {
    try {
      const url = `https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.facebook.com%2F${page.name.toLowerCase()}%2F`;
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data.status !== "ok" || !data.items) continue;

      for (const it of data.items) {
        if (isDuplicate(it as unknown as Item)) continue;
        const item: Item = {
          title: it.title ?? "",
          link: it.link ?? "",
          desc: cleanDesc(strip(it.description ?? "")),
          thumb: it.thumbnail ?? "",
          topic: page.topic,
          outlet: `Facebook/${page.name}`,
          date: Date.parse(it.pubDate ?? "") || Date.now(),
          quality: 0.5,
        };
        if (isLowEffort(item)) continue;
        markSeen(item);
        allItems.push(item);
      }
    } catch {
      continue;
    }
  }

  return allItems;
}

export async function fetchLive(): Promise<PostView[]> {
  // Dedupe sets are per-aggregation: without resetting, a warm server
  // process would progressively drop every source it has already seen.
  SEEN_TITLES.clear();
  SEEN_LINKS.clear();

  // Fetch persisted brand posts from API (avoids client-side Supabase issues)
  let dbPosts: PostView[] = [];
  try {
    const res = await fetch(`${apiBaseUrl()}/api/social/feed`, { next: { revalidate: 60 } });
    if (res.ok) {
      const json = await res.json();
      if (json.posts) dbPosts = json.posts;
    }
  } catch {
    /* ignore */
  }

  // Fetch live RSS feeds
  const batches = await Promise.allSettled(FEEDS.map(pullFeed));
  let items: Item[] = [];
  for (const batch of batches) {
    if (batch.status === "fulfilled") {
      items = items.concat(batch.value);
    } else {
      console.warn("Feed fetch failed:", batch.reason);
    }
  }
  items = items.filter((it) => it.title);
  
  // Add additional sources (Facebook, Reddit, HN, Dev.to)
  const [fbItems, redditItems, hnItems, devToItems] = await Promise.allSettled([
    pullFacebook(),
    pullReddit(),
    pullHN(),
    pullDevTo(),
  ]);

  for (const result of [fbItems, redditItems, hnItems, devToItems]) {
    if (result.status === "fulfilled") {
      items = items.concat(result.value);
    } else {
      console.warn("Feed fetch failed:", result.reason);
    }
  }

  items = items.filter((it) => it.title);

  // Filter by quality and recency
  const now = Date.now();
  const MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days
  items = items
    .filter((it) => !isLowEffort(it))
    .filter((it) => (it.quality ?? 0.5) >= 0.3)
    // Videos are evergreen (a Starship flight from three weeks ago is
    // still headline material): allow them a longer window vs 7d for text —
    // 90 days for Space (launch cadence is sparse) and for tech interviews
    // (long-form conversations stay relevant), 30 days otherwise.
    .filter((it) => {
      const age = now - it.date;
      if (age < MAX_AGE) return true;
      if (!it.videoEmbed) return false;
      const limit = it.topic === "Space" || it.guest ? 90 : 30;
      return age < limit * 24 * 60 * 60 * 1000;
    })
    .filter((it) => it.title.length >= 15);

  // Add brand posts
  items = items.concat(generateBrandPosts());

  // Sort by quality * recency; posts that already carry their own video
  // get a boost so video-rich items make the cut more often. Space and
  // Sports get a further boost — they are headline verticals (launches,
  // planet views, match highlights) and must reliably fill the feed.
  const scoreOf = (it: Item) => {
    const ageDays = (now - it.date) / (24 * 60 * 60 * 1000);
    const effectiveAge = it.videoEmbed ? Math.min(ageDays, 7) : ageDays;
    return (
      (it.quality ?? 0.5) * (1 / (1 + effectiveAge)) +
      (it.videoEmbed ? 0.2 : 0) +
      (it.guest ? 0.08 : 0) +
      (it.topic === "Space" || it.topic === "Sports" ? 0.25 : 0)
    );
  };
  items.sort((a, b) => scoreOf(b) - scoreOf(a));

  const topItems = items.slice(0, 56);

  // Guarantee minimum Space/Sports representation in the top 56 by swapping
  // in the best remaining items of those topics (total size unchanged, so
  // server enrichment cost and client payload are unaffected).
  const ensureTopicQuota = (topic: string, quota: number, videoQuota = 0) => {
    const countTotal = () => topItems.filter((i) => i.topic === topic).length;
    const countVideo = () => topItems.filter((i) => i.topic === topic && i.videoEmbed).length;
    const swapIn = (cand: Item): boolean => {
      if (topItems.includes(cand)) return false;
      for (let idx = topItems.length - 1; idx >= 0; idx--) {
        const t = topItems[idx];
        if (t && t.topic !== "Space" && t.topic !== "Sports") {
          topItems.splice(idx, 1, cand);
          return true;
        }
      }
      return false;
    };
    // Phase 1: guarantee video items for the topic (launch streams,
    // highlights) — they must not be crowded out by fresher text items.
    if (videoQuota > 0) {
      const videoCands = items.filter((i) => i.topic === topic && i.videoEmbed);
      for (const cand of videoCands) {
        if (countVideo() >= videoQuota) break;
        swapIn(cand);
      }
    }
    // Phase 2: guarantee the topic's total representation.
    for (const cand of items) {
      if (countTotal() >= quota) break;
      if (cand.topic === topic) swapIn(cand);
    }
  };
  ensureTopicQuota("Space", 12, 8);
  ensureTopicQuota("Sports", 20, 12);
  // Cap Sports: channel feeds upload daily, so boosts alone would flood the
  // top 56. Swap excess (oldest-ranked) Sports items for the best remaining
  // non-Sports items, then re-guarantee the Space minimum.
  const MAX_SPORTS_TOP = 20;
  while (topItems.filter((i) => i.topic === "Sports").length > MAX_SPORTS_TOP) {
    const cand = items.find((i) => i.topic !== "Sports" && !topItems.includes(i));
    if (!cand) break;
    // Evict the lowest-scoring Sports item, text before video — never the
    // quota-swapped videos sitting at the end of the array.
    let victimIdx = -1;
    let victimVideo = Infinity;
    let victimScore = Infinity;
    topItems.forEach((it, idx) => {
      if (it.topic !== "Sports") return;
      const v = it.videoEmbed ? 1 : 0;
      const s = scoreOf(it);
      if (v < victimVideo || (v === victimVideo && s < victimScore)) {
        victimVideo = v;
        victimScore = s;
        victimIdx = idx;
      }
    });
    if (victimIdx < 0) break;
    topItems.splice(victimIdx, 1, cand);
  }
  ensureTopicQuota("Space", 12, 8);
  // Per-outlet floor for SpaceX (sparse upload cadence): its launch videos
  // must appear even when fresher NASA/Space.com items outrank them.
  const ensureOutletQuota = (outlet: string, quota: number) => {
    const candidates = [...items].sort(
      (a, b) => Number(!!b.videoEmbed) - Number(!!a.videoEmbed)
    );
    for (const cand of candidates) {
      if (topItems.filter((i) => i.outlet === outlet).length >= quota) break;
      if (cand.outlet !== outlet || topItems.includes(cand)) continue;
      for (let idx = topItems.length - 1; idx >= 0; idx--) {
        const t = topItems[idx];
        if (t && t.topic !== "Space" && t.topic !== "Sports" && !t.guest) {
          topItems.splice(idx, 1, cand);
          break;
        }
      }
    }
  };
  ensureOutletQuota("SpaceX", 2);
  // One floor slot per interview show: a tech-personality conversation must
  // surface in the top 56 even when a same-week news burst outranks it.
  for (const outlet of Array.from(INTERVIEW_OUTLETS)) ensureOutletQuota(outlet, 1);
  topItems.sort((a, b) => scoreOf(b) - scoreOf(a));

  // Attach the video embedded in each linked news article itself
  // (server-side fetch — article pages block browser CORS).
  await enrichArticleVideos(topItems);

  const livePosts = await Promise.all(topItems.map(toPost));

  // Merge and order newest-first (X-style): freshly published/generated
  // posts land at the top and surface via the pending banner on poll.
  const merged = [...livePosts, ...dbPosts];
  const seen = new Set<string>();
  const deduped = merged.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
  deduped.sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
  if (deduped.length <= 90) return deduped;
  // Newest-first slice to 90, but never drop a Space/Sports video or a
  // tech-personality interview (both are evergreen — they can be weeks old)
  // — swap it in for the oldest non-video post instead.
  const selected = deduped.slice(0, 90);
  const isSpaceSportsVideo = (p: PostView) =>
    !!p.video &&
    (p.topic === "Space" ||
      p.topic === "Sports" ||
      (p._meta?.outlet != null && INTERVIEW_OUTLETS.has(p._meta.outlet)));
  for (const cand of deduped.slice(90)) {
    if (!isSpaceSportsVideo(cand)) continue;
    for (let idx = selected.length - 1; idx >= 0; idx--) {
      const t = selected[idx];
      if (t && !isSpaceSportsVideo(t)) {
        selected.splice(idx, 1, cand);
        break;
      }
    }
  }
  selected.sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
  return selected;
}
