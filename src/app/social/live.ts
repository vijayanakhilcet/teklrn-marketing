import { personas, brandPosters, type Persona, type BrandPoster } from "@/app/social/data";
import type { PostView, Profile } from "@/lib/social-store";
import { videoFor } from "@/app/social/images";

type Feed = { url: string; topic: string; outlet: string };

const FEEDS: Feed[] = [
  { url: "https://feeds.bbci.co.uk/news/world/rss.xml", topic: "World", outlet: "BBC" },
  { url: "https://feeds.bbci.co.uk/news/technology/rss.xml", topic: "Tech", outlet: "BBC" },
  { url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", topic: "Science", outlet: "BBC" },
  { url: "https://feeds.bbci.co.uk/news/business/rss.xml", topic: "Finance", outlet: "BBC" },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml", topic: "Tech", outlet: "NYT" },
  { url: "https://techcrunch.com/feed/", topic: "Tech", outlet: "TechCrunch" },
  { url: "https://www.theverge.com/rss/index.xml", topic: "Tech", outlet: "The Verge" },
  { url: "https://www.wired.com/feed/rss", topic: "Tech", outlet: "Wired" },
  { url: "https://www.theguardian.com/world/rss", topic: "World", outlet: "Guardian" },
  { url: "https://www.theguardian.com/technology/rss", topic: "Tech", outlet: "Guardian" },
  { url: "https://www.cnbc.com/id/100003114/device/rss/rss.html", topic: "Finance", outlet: "CNBC" },
  { url: "https://www.nasa.gov/rss/dyn/breaking_news.rss", topic: "Space", outlet: "NASA" },
  { url: "https://www.espn.com/espn/rss/news", topic: "Sports", outlet: "ESPN" },
];

type RssItem = { title?: string; link?: string; description?: string; thumbnail?: string; pubDate?: string; enclosure?: { url?: string; type?: string } };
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
};

function videoForTopic(topic: string, seed?: string): string | undefined {
  return videoFor(topic, seed);
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function strip(html: string) {
  return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function extractVideoEmbed(outlet: string, item: RssItem): string | undefined {
  const enc = item.enclosure;
  if (enc?.url && enc.type?.startsWith("video/")) return enc.url;
  return undefined;
}

function brandPosterForTopic(topic: string): BrandPoster | undefined {
  const matches = brandPosters.filter((p) => p.topic === topic);
  if (!matches.length) return undefined;
  return matches[hash(topic) % matches.length];
}

async function pullFeed(feed: Feed): Promise<Item[]> {
  try {
    const url = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
    const response = await fetch(url);
    if (!response.ok) {
      console.warn(`RSS feed ${feed.outlet} (${feed.topic}) returned ${response.status}`);
      return [];
    }
    const data = (await response.json()) as RssResp;
    if (data.status !== "ok" || !data.items) return [];
    return data.items.map((it) => ({
      title: it.title ?? "",
      link: it.link ?? "",
      desc: strip(it.description ?? ""),
      thumb: it.thumbnail ?? "",
      topic: feed.topic,
      outlet: feed.outlet,
      date: Date.parse(it.pubDate ?? "") || Date.now(),
      videoEmbed: extractVideoEmbed(feed.outlet, it) ?? videoForTopic(feed.topic, it.title ?? it.link),
    }));
  } catch (err) {
    console.warn(`RSS feed ${feed.outlet} (${feed.topic}) failed:`, err);
    return [];
  }
}

async function pullHN(): Promise<Item[]> {
  try {
    const ids = (await fetch("https://hacker-news.firebaseio.com/v0/topstories.json").then((r) => r.json())) as number[];
    const items = await Promise.all(
      ids.slice(0, 10).map((id) =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then((r) => r.json()),
      ),
    );
    return items
      .filter((it) => it && it.title)
      .map((it) => ({
        title: it.title as string,
        link: `https://news.ycombinator.com/item?id=${it.id}`,
        desc: "",
        thumb: "",
        topic: "Tech",
        outlet: "HN",
        date: (it.time as number) * 1000,
        videoEmbed: videoForTopic("Tech", it.title ?? ""),
      }));
  } catch {
    return [];
  }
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
      videoEmbed: videoForTopic("Social", item.title ?? ""),
    },
    {
      title: "Instagram launches AI-powered creative tools for Reels",
      link: "https://about.instagram.com/blog/announcements/ai-creative-tools-reels",
      desc: "New generative AI features let creators edit videos with text prompts, auto-generate captions, and remix audio. Rolling out globally this month.",
      thumb: "",
      topic: "Social",
      outlet: "Instagram",
      date: now - 1000 * 60 * 30,
      videoEmbed: videoForTopic("Social", item.title ?? ""),
    },
    {
      title: "TikTok Shop hits $100M daily GMV in US",
      link: "https://newsroom.tiktok.com/en-us/tiktok-shop-milestone",
      desc: "Ecommerce integration drives massive creator earnings. Live shopping streams now rival QVC-era TV revenue for top influencers.",
      thumb: "",
      topic: "Social",
      outlet: "TikTok",
      date: now - 1000 * 60 * 45,
      videoEmbed: videoForTopic("Social", item.title ?? ""),
    },
    {
      title: "X rolls out long-form video monetization for Premium",
      link: "https://blog.x.com/en_us/topics/product/2024/video-monetization",
      desc: "Creators can now earn ad revenue on videos up to 3 hours. Part of X's push to become a 'video-first' platform competing with YouTube.",
      thumb: "",
      topic: "Social",
      outlet: "X",
      date: now - 1000 * 60 * 60,
      videoEmbed: videoForTopic("Social", item.title ?? ""),
    },
    {
      title: "Meta unveils Orion AR glasses prototype",
      link: "https://about.facebook.com/realitylabs/orion-ar-glasses",
      desc: "First true augmented reality glasses with holographic displays. Weighs 98g, 70° FOV, neural wristband control. Dev kits shipping 2025.",
      thumb: "",
      topic: "Tech",
      outlet: "Meta",
      date: now - 1000 * 60 * 90,
      videoEmbed: videoForTopic("Tech", it.title ?? ""),
    },
    {
      title: "LinkedIn hits 1B members, launches AI career coach",
      link: "https://news.linkedin.com/2024/linkedin-1-billion-members",
      desc: "Platform crosses billion-user milestone. New AI agent reviews profiles, suggests skills, drafts messages, and matches jobs automatically.",
      thumb: "",
      topic: "Social",
      outlet: "LinkedIn",
      date: now - 1000 * 60 * 120,
      videoEmbed: videoForTopic("Social", item.title ?? ""),
    },
    {
      title: "Discord launches embedded app SDK for developers",
      link: "https://discord.com/blog/embedded-app-sdk-launch",
      desc: "Build apps that run natively inside Discord voice channels. Activities platform opens to all developers with revenue share model.",
      thumb: "",
      topic: "Tech",
      outlet: "Discord",
      date: now - 1000 * 60 * 150,
      videoEmbed: videoForTopic("Tech", it.title ?? ""),
    },
    {
      title: "Reddit IPO: RDDT shares surge 48% on debut",
      link: "https://www.redditinc.com/blog/reddit-goes-public",
      desc: "First major social media IPO since Pinterest. Valued at $6.4B. API pricing changes and data licensing drive new revenue streams.",
      thumb: "",
      topic: "Finance",
      outlet: "Reddit",
      date: now - 1000 * 60 * 180,
      videoEmbed: videoForTopic("Finance", item.title ?? ""),
    },
    {
      title: "Netflix adds 13M subscribers, cracks password sharing",
      link: "https://about.netflix.com/en/newsroom/q4-2024-earnings",
      desc: "Paid sharing rollout converts 80% of borrowers to paid accounts. Ad tier hits 40M MAU. Gaming library expands to 100+ titles.",
      thumb: "",
      topic: "Music",
      outlet: "Netflix",
      date: now - 1000 * 60 * 210,
      videoEmbed: videoForTopic("Music", item.title ?? ""),
    },
    {
      title: "Tesla FSD v12.4: End-to-end neural nets drive 99% of miles",
      link: "https://www.tesla.com/blog/fsd-v12-4-release",
      desc: "Vision-only system removes 300K lines of C++ code. Human-like driving in complex urban scenarios. Wide release to all HW3 cars.",
      thumb: "",
      topic: "Tech",
      outlet: "Tesla",
      date: now - 1000 * 60 * 240,
      videoEmbed: videoForTopic("Tech", it.title ?? ""),
    },
    {
      title: "OpenAI Sora: 60-second photorealistic video generation",
      link: "https://openai.com/sora",
      desc: "Text-to-video model creates minute-long clips with consistent physics, lighting, and character persistence. Red teaming underway before release.",
      thumb: "",
      topic: "AI",
      outlet: "OpenAI",
      date: now - 1000 * 60 * 270,
      videoEmbed: videoForTopic("AI", item.title ?? ""),
    },
    {
      title: "NVIDIA Blackwell GPUs: 25x AI inference performance",
      link: "https://www.nvidia.com/en-us/data-center/blackwell/",
      desc: "New architecture delivers 20 petaflops FP4. GB200 NVL72 rack-scale system. Google, Microsoft, Meta, OpenAI first in line for 2025 delivery.",
      thumb: "",
      topic: "AI",
      outlet: "NVIDIA",
      date: now - 1000 * 60 * 300,
      videoEmbed: videoForTopic("AI", item.title ?? ""),
    },
    {
      title: "Apple Vision Pro: 2M units sold in first 100 days",
      link: "https://www.apple.com/newsroom/2024/04/apple-vision-pro-milestone",
      desc: "Spatial computing platform exceeds internal targets. 600+ native apps. Enterprise adoption accelerating in design, medical, training.",
      thumb: "",
      topic: "Tech",
      outlet: "Apple",
      date: now - 1000 * 60 * 330,
      videoEmbed: videoForTopic("Tech", it.title ?? ""),
    },
    {
      title: "Disney+ hits 164M subscribers, turns profitable",
      link: "https://thewaltdisneycompany.com/disney-q2-earnings",
      desc: "Streaming business achieves operating profit for first time. ESPN flagship streaming launching 2025. Hulu integration complete.",
      thumb: "",
      topic: "Music",
      outlet: "Disney",
      date: now - 1000 * 60 * 360,
      videoEmbed: videoForTopic("Music", item.title ?? ""),
    },
    {
      title: "Amazon AWS Q1 revenue $25B, AI driving 30% growth",
      link: "https://aws.amazon.com/blogs/aws/aws-q1-2024-results",
      desc: "Bedrock and Q Business adoption accelerating. Custom Trainium2 chips power Anthropic Claude 3.5. $100B annual run rate in sight.",
      thumb: "",
      topic: "Tech",
      outlet: "Amazon",
      date: now - 1000 * 60 * 390,
      videoEmbed: videoForTopic("Tech", it.title ?? ""),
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

function toPost(item: Item): PostView {
  const brandPoster = brandPosterForTopic(item.topic);
  const persona = brandPoster ?? personas[hash(item.link) % personas.length]!;
  const hashtags = (brandPoster?.hashtags ?? []).slice(0, 3).join(" ") ?? "";
  const body = item.desc && item.desc.length > 40 ? `${item.title}\n\n${item.desc}\n\n${hashtags}` : `${item.title}\n\n${hashtags}`;
  return {
    id: `live-${hash(item.link)}`,
    author: toProfile(persona),
    topic: item.topic,
    img: item.thumb,
    body,
    created: new Date(item.date).toISOString(),
    likeCount: 0,
    repostCount: 0,
    commentCount: 0,
    liked: false,
    reposted: false,
    _meta: { outlet: item.outlet, videoEmbed: item.videoEmbed, sourceLink: item.link },
  } as PostView & { _meta?: { outlet: string; videoEmbed?: string; sourceLink: string } };
}

export async function fetchLive(): Promise<PostView[]> {
  // Fetch persisted brand posts from API (avoids client-side Supabase issues)
  let dbPosts: PostView[] = [];
  try {
    const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
    const res = await fetch(`${baseUrl}/api/social/feed`, { next: { revalidate: 60 } });
    if (res.ok) {
      const json = await res.json();
      if (json.posts) dbPosts = json.posts;
    }
  } catch {
    /* ignore */
  }

  // Fetch live RSS feeds
  const batches = await Promise.all(FEEDS.map(pullFeed));
  let items = batches.flat().filter((it) => it.title);
  if (items.length < 6) items = items.concat(await pullHN());
  items = items.concat(generateBrandPosts());
  items.sort((a, b) => b.date - a.date);

  const livePosts = items.slice(0, 12).map(toPost);

  // Merge: DB posts first (persisted), then live posts
  const merged = [...dbPosts, ...livePosts];
  const seen = new Set<string>();
  return merged.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  }).slice(0, 24);
}
