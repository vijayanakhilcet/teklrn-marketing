import { NextRequest, NextResponse } from "next/server";
import { supabase, supabaseServer } from "@/lib/supabase";
import { brandPosters, type BrandPoster } from "@/app/social/data";
import { postImageUrl } from "@/app/social/images";

const BRAND_POST_TEMPLATES = [
  {
    title: "Just launched: {feature} — changing how creators {action}",
    desc: "Our new {feature} lets you {benefit}. Early adopters already seeing {metric} improvement. Try it now: {link}",
    topic: "Social",
  },
  {
    title: "Breaking: {company} unveils {product} with {spec}",
    desc: "The {product} features {spec} and {spec2}. Developers can access via {platform}. Full docs: {link}",
    topic: "Tech",
  },
  {
    title: "AI milestone: {model} achieves {benchmark} on {task}",
    desc: "Our latest model {model} sets new SOTA on {task} with {benchmark}. Open weights coming soon. Paper: {link}",
    topic: "AI",
  },
  {
    title: "Earnings: {company} Q{qtr} revenue ${rev}B, {metric} up {pct}%",
    desc: "Strong quarter driven by {driver}. {segment} grew {pct2}%. Guidance raised for next quarter. Transcript: {link}",
    topic: "Finance",
  },
  {
    title: "New research: {finding} could transform {field}",
    desc: "Study published in {journal} shows {finding}. Implications for {application}. Full paper: {link}",
    topic: "Science",
  },
  {
    title: "Mission update: {mission} achieves {milestone}",
    desc: "{agency} confirms {mission} successfully {action}. Next phase: {next_step}. Live coverage: {link}",
    topic: "Space",
  },
  {
    title: "{league} {event}: {team} wins in {fashion}",
    desc: "Historic {event} as {team} {action}. {player} named MVP with {stat}. Highlights: {link}",
    topic: "Sports",
  },
  {
    title: "Gaming news: {game} {update} launches today",
    desc: "The {update} brings {feature}, {feature2}, and {feature3}. {platform} players get early access. Patch notes: {link}",
    topic: "Gaming",
  },
  {
    title: "Music: {artist} drops surprise {type} — {detail}",
    desc: "Unexpected release from {artist} features {collab}. Streaming records shattered in first hour. Listen: {link}",
    topic: "Music",
  },
];

const COMPANY_DATA: Record<string, { features: string[]; products: string[]; metrics: string[]; drivers: string[] }> = {
  YouTube: { features: ["Shorts monetization", "AI video editing", "Live shopping", "Creator music"], products: ["YouTube Shorts", "YouTube Music", "YouTube TV"], metrics: ["30% revenue increase", "2x watch time", "50% more creators"], drivers: ["Shorts growth", "Premium subscriptions", "Ad revenue"] },
  Instagram: { features: ["AI Reels editor", "Collab posts", "Broadcast channels", "Subscriptions"], products: ["Reels", "Stories", "Threads"], metrics: ["40% engagement boost", "25% time spent"], drivers: ["Reels", "Creator tools", "Shopping"] },
  TikTok: { features: ["TikTok Shop", "Series monetization", "Effect House", "SoundOn"], products: ["TikTok Shop", "CapCut", "TikTok Music"], metrics: ["$100M daily GMV", "3x creator earnings"], drivers: ["Ecommerce", "Live streaming", "Ads"] },
  X: { features: ["Video monetization", "Long-form posts", "Communities", "Verified orgs"], products: ["X Premium", "X Ads", "Grok AI"], metrics: ["50% video revenue share", "2x long-form"], drivers: ["Subscriptions", "Data licensing", "Ads"] },
  Meta: { features: ["Orion AR glasses", "Llama 3", "Meta AI", "Horizon Worlds"], products: ["Quest 3", "Ray-Ban Meta", "WhatsApp"], metrics: ["3B daily users", "$40B AI investment"], drivers: ["AI", "Reality Labs", "Family of apps"] },
  LinkedIn: { features: ["AI career coach", "Skills assessment", "Video profiles", "Newsletter tools"], products: ["LinkedIn Learning", "Recruiter", "Sales Navigator"], metrics: ["1B members", "40% premium growth"], drivers: ["Talent solutions", "Marketing", "Premium"] },
  Discord: { features: ["Embedded apps", "Shop", "Quest", "Forum channels"], products: ["Nitro", "Discord Dev"], metrics: ["200M MAU", "1.5M active servers"], drivers: ["Nitro", "App platform", "Server boosts"] },
  Reddit: { features: ["Data licensing", "API tiers", "Collectible avatars", "Mod tools"], products: ["Reddit Pro", "Ads API"], metrics: ["$800M revenue", "73M daily users"], drivers: ["Advertising", "Data licensing", "Premium"] },
  Netflix: { features: ["Gaming expansion", "Live events", "Ad tier", "Spatial audio"], products: ["Netflix Games", "Netflix Shop"], metrics: ["13M new subs", "40M ad tier MAU"], drivers: ["Paid sharing", "Ad tier", "Content"] },
  Tesla: { features: ["FSD v12", "Robotaxi", "Optimus", "4680 cells"], products: ["Model Y", "Cybertruck", "Megapack"], metrics: ["99% neural net miles", "2M FSD miles"], drivers: ["Auto", "Energy", "FSD"] },
  OpenAI: { features: ["Sora", "GPT-4o", "Voice mode", "Enterprise"], products: ["ChatGPT", "API", "DALL-E"], metrics: ["200M weekly users", "$3.4B ARR"], drivers: ["ChatGPT Plus", "API", "Enterprise"] },
  NVIDIA: { features: ["Blackwell", "NVLink", "CUDA-Q", "Omniverse"], products: ["H100", "GB200", "DGX"], metrics: ["25x inference", "$1T market cap"], drivers: ["Data center", "Gaming", "Pro viz"] },
  Apple: { features: ["Vision Pro", "Apple Intelligence", "M4 chips", "Satellite SOS"], products: ["iPhone 16", "MacBook Pro", "iPad Pro"], metrics: ["2M Vision Pro", "$85B services"], drivers: ["iPhone", "Services", "Wearables"] },
  Disney: { features: ["ESPN streaming", "Hulu merge", "Parks tech", "Disney+ ads"], products: ["Disney+", "ESPN+", "Hulu"], metrics: ["164M D+ subs", "Streaming profit"], drivers: ["Parks", "Streaming", "Linear TV"] },
  Amazon: { features: ["Bedrock", "Trainium2", "Q Business", "Project Kuiper"], products: ["AWS", "Prime", "Alexa"], metrics: ["$100B AWS run rate", "200M Prime"], drivers: ["AWS", "Ads", "Subscription"] },
  Google: { features: ["Gemini 1.5", "AI Overviews", "Project Astra", "Trillium TPU"], products: ["Search", "Cloud", "YouTube", "Android"], metrics: ["$300B revenue", "2B AI users"], drivers: ["Search", "Cloud", "YouTube"] },
  Microsoft: { features: ["Copilot", "Phi-3", "Azure AI", "Fabric"], products: ["Azure", "Office 365", "GitHub"], metrics: ["$200B cloud", "1.8B Windows"], drivers: ["Cloud", "Productivity", "Gaming"] },
  "Google DeepMind": { features: ["AlphaFold 3", "Gemini", "SIMA", "GraphCast"], products: ["AlphaFold", "Gemini", "WaveNet"], metrics: ["50M protein structures", "SOTA benchmarks"], drivers: ["Research", "Google products", "Licensing"] },
  "Hugging Face": { features: ["Transformers", "Spaces", "Inference endpoints", "AutoTrain"], products: ["Hub", "Enterprise", "Datasets"], metrics: ["1M models", "500K spaces"], drivers: ["Enterprise", "Compute", "Community"] },
  "Stability AI": { features: ["SD 3", "Stable Video", "Stable Audio", "Stable LM"], products: ["Stable Diffusion", "DreamStudio"], metrics: ["1B downloads", "10M daily users"], drivers: ["Membership", "API", "Enterprise"] },
  Midjourney: { features: ["v6", "Style tuner", "Character ref", "Video"], products: ["Discord bot", "Web alpha"], metrics: ["20M users", "$200M ARR"], drivers: ["Subscriptions", "Enterprise", "API"] },
  Runway: { features: ["Gen-3", "Act-One", "Lip Sync", "Camera Control"], products: ["Gen-2", "Gen-3 Alpha"], metrics: ["10M creators", "Hollywood adoption"], drivers: ["Pro plans", "Enterprise", "API"] },
  Pika: { features: ["Pika 1.0", "Extend", "Modify", "Sound"], products: ["Pika Art", "Pika API"], metrics: ["5M users", "50M videos"], drivers: ["Pro", "API", "Enterprise"] },
  Sora: { features: ["60s video", "Physics sim", "Multi-shot", "Style transfer"], products: ["Sora"], metrics: ["Red teaming", "Creative partners"], drivers: ["Enterprise", "Creative", "API"] },
};

const GATEWAY_URL = "https://ai-gateway.kilo.ai/api/v1/chat/completions";

async function generateAIBrandPost(poster: BrandPoster, recentNews: string): Promise<{ title: string; desc: string; topic: string } | null> {
  try {
    const prompt = `You are ${poster.name}'s official social media account. Create an engaging, authentic social media post about a recent development.

Company: ${poster.name}
Handle: @${poster.handle}
Topic focus: ${poster.topic}
Hashtags: ${poster.hashtags?.join(" ") || ""}

Recent news context: ${recentNews || "No specific recent news - create a general engaging post about the company's domain."}

Requirements:
- Write in the authentic voice of ${poster.name}
- Include a compelling hook in the first line
- Add 2-3 sentences of context/detail
- Include 2-3 relevant hashtags at the end
- Keep it under 280 characters total
- Make it engaging and shareable
- Sound like a real company announcement, not marketing fluff

Return ONLY a JSON object with: { "title": "hook line", "desc": "detail sentences", "topic": "${poster.topic}" }`;

    const response = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer anonymous",
      },
      body: JSON.stringify({
        model: "kilo-auto/free",
        messages: [{ role: "user", content: prompt }],
        stream: false,
        temperature: 0.8,
        max_tokens: 300,
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";
    
    // Try to parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.title && parsed.desc) {
        return { title: parsed.title, desc: parsed.desc, topic: poster.topic };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function generateBrandPost(poster: BrandPoster): { title: string; desc: string; topic: string } {
  const templates = BRAND_POST_TEMPLATES.filter((t) => t.topic === poster.topic || t.topic === "Tech" || t.topic === "AI");
  const template = templates[Math.floor(Math.random() * templates.length)];
  const data = COMPANY_DATA[poster.name] || { features: ["new feature"], products: ["new product"], metrics: ["growth"], drivers: ["innovation"] };

  const feature = data.features[Math.floor(Math.random() * data.features.length)];
  const product = data.products[Math.floor(Math.random() * data.products.length)];
  const metric = data.metrics[Math.floor(Math.random() * data.metrics.length)];
  const driver = data.drivers[Math.floor(Math.random() * data.drivers.length)];
  const spec = `${Math.floor(Math.random() * 10) + 1}x faster`;
  const spec2 = `${Math.floor(Math.random() * 50) + 10}% more efficient`;
  const benchmark = `${(Math.random() * 20 + 80).toFixed(1)}%`;
  const task = ["coding", "reasoning", "multimodal", "long-context"][Math.floor(Math.random() * 4)];
  const model = `${poster.name} ${["Ultra", "Pro", "Max", "Next"][Math.floor(Math.random() * 4)]}`;
  const qtr = ["Q1", "Q2", "Q3", "Q4"][Math.floor(Math.random() * 4)];
  const rev = (Math.random() * 50 + 10).toFixed(1);
  const pct = Math.floor(Math.random() * 40 + 10);
  const pct2 = Math.floor(Math.random() * 30 + 5);
  const finding = ["breakthrough in", "novel approach to", "new mechanism for"][Math.floor(Math.random() * 3)] + " " + ["quantum computing", "battery tech", "AI alignment", "fusion"][Math.floor(Math.random() * 4)];
  const field = ["energy", "computing", "medicine", "materials"][Math.floor(Math.random() * 4)];
  const journal = ["Nature", "Science", "Cell", "PNAS"][Math.floor(Math.random() * 4)];
  const mission = ["Artemis", "Starship", "Perseverance", "Europa Clipper"][Math.floor(Math.random() * 4)];
  const agency = ["NASA", "SpaceX", "ESA", "JAXA"][Math.floor(Math.random() * 4)];
  const action = ["landed", "docked", "collected samples", "returned data"][Math.floor(Math.random() * 4)];
  const next_step = ["crew mission", "sample return", "base construction", "deep space"][Math.floor(Math.random() * 4)];
  const league = ["NFL", "NBA", "FIFA", "MLB"][Math.floor(Math.random() * 4)];
  const event = ["Finals", "World Cup", "Super Bowl", "Championship"][Math.floor(Math.random() * 4)];
  const team = ["Chiefs", "Lakers", "Argentina", "Dodgers"][Math.floor(Math.random() * 4)];
  const player = ["Mahomes", "James", "Messi", "Ohtani"][Math.floor(Math.random() * 4)];
  const stat = ["50 pts", "40 pts", "3 goals", "3 HRs"][Math.floor(Math.random() * 4)];
  const game = ["GTA VI", "Elden Ring DLC", "Halo Infinite", "Marvel Rivals"][Math.floor(Math.random() * 4)];
  const update = ["Season 2", "Patch 2.0", "DLC", "Update 1.5"][Math.floor(Math.random() * 4)];
  const feature2 = ["new map", "new mode", "cross-play", "ray tracing"][Math.floor(Math.random() * 4)];
  const feature3 = ["bug fixes", "performance boost", "new weapons", "ranked mode"][Math.floor(Math.random() * 4)];
  const artist = ["Taylor Swift", "Drake", "Beyoncé", "Bad Bunny"][Math.floor(Math.random() * 4)];
  const type = ["album", "single", "video", "doc"][Math.floor(Math.random() * 4)];
  const collab = ["feat. Kendrick", "feat. SZA", "feat. Travis", "solo"][Math.floor(Math.random() * 4)];
  const detail = ["breaking records", "surprise drop", "visual album", "live session"][Math.floor(Math.random() * 4)];
  const benefit = ["edit in seconds", "earn more", "reach millions", "save hours"][Math.floor(Math.random() * 4)];
  const link = `https://${poster.handle.toLowerCase()}.com/news/${Date.now()}`;

  const title = template.title
    .replace("{feature}", feature)
    .replace("{action}", benefit)
    .replace("{company}", poster.name)
    .replace("{product}", product)
    .replace("{spec}", spec)
    .replace("{spec2}", spec2)
    .replace("{model}", model)
    .replace("{benchmark}", benchmark)
    .replace("{task}", task)
    .replace("{qtr}", qtr)
    .replace("{rev}", rev)
    .replace("{pct}", pct.toString())
    .replace("{metric}", metric)
    .replace("{driver}", driver)
    .replace("{pct2}", pct2.toString())
    .replace("{finding}", finding)
    .replace("{field}", field)
    .replace("{journal}", journal)
    .replace("{mission}", mission)
    .replace("{agency}", agency)
    .replace("{next_step}", next_step)
    .replace("{league}", league)
    .replace("{event}", event)
    .replace("{team}", team)
    .replace("{player}", player)
    .replace("{stat}", stat)
    .replace("{game}", game)
    .replace("{update}", update)
    .replace("{feature2}", feature2)
    .replace("{feature3}", feature3)
    .replace("{artist}", artist)
    .replace("{type}", type)
    .replace("{collab}", collab)
    .replace("{detail}", detail);

  const desc = template.desc
    .replace("{feature}", feature)
    .replace("{benefit}", benefit)
    .replace("{link}", link)
    .replace("{product}", product)
    .replace("{spec}", spec)
    .replace("{spec2}", spec2)
    .replace("{platform}", "API")
    .replace("{model}", model)
    .replace("{task}", task)
    .replace("{benchmark}", benchmark)
    .replace("{driver}", driver)
    .replace("{finding}", finding)
    .replace("{application}", field)
    .replace("{journal}", journal)
    .replace("{action}", action)
    .replace("{next_step}", next_step)
    .replace("{team}", team)
    .replace("{player}", player)
    .replace("{feature}", feature)
    .replace("{feature2}", feature2)
    .replace("{feature3}", feature3)
    .replace("{artist}", artist)
    .replace("{collab}", collab);

  return { title, desc, topic: poster.topic };
}

async function fetchRecentNewsForTopic(topic: string): Promise<string> {
  try {
    // This would ideally fetch from the live.ts sources
    // For now, return a topic-specific prompt
    const topicContexts: Record<string, string> = {
      AI: "Latest: New open-source models matching GPT-4, AI regulation advancing in EU, breakthrough in reasoning capabilities",
      Tech: "Latest: Major cloud outages, new developer APIs, chip breakthroughs, keynote season announcements",
      Science: "Latest: Battery density breakthroughs, fossil discoveries rewriting history, fusion energy records",
      Space: "Latest: Crew launches, new planetary discoveries, lunar mission payloads, Starship test flights",
      Finance: "Latest: Inflation cooling, rate cut expectations, major IPOs, earnings beats",
      Sports: "Latest: Championship finals, record-breaking performances, underdog victories",
      Gaming: "Latest: Surprise indie hits, console updates, long-awaited remakes announced",
      Music: "Latest: Festival lineups, viral independent artists, surprise collaborations",
      Climate: "Latest: Renewable records, glacier melt data, city cooling initiatives",
      World: "Latest: Peace talks, heatwave emergencies, record election turnouts",
      Social: "Latest: Platform monetization updates, creator economy growth, new AI creative tools",
    };
    return topicContexts[topic] || "General tech and industry updates";
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
    }

    const body = await req.json().catch(() => ({}));
    const count = Math.min(Math.max(body.count || 5, 1), 20);
    const posterNames = body.posters as string[] | undefined;
    const useAI = body.useAI !== false; // Default to true

    const availablePosters = posterNames
      ? brandPosters.filter((p) => posterNames.includes(p.name))
      : brandPosters;

    console.log("Generate: availablePosters", availablePosters.length, "count", count, "useAI", useAI);

    const generated = [];
    for (let i = 0; i < count; i++) {
      const poster = availablePosters[Math.floor(Math.random() * availablePosters.length)];
      
      let title: string, desc: string, topic: string;
      
      if (useAI) {
        const recentNews = await fetchRecentNewsForTopic(poster.topic);
        const aiResult = await generateAIBrandPost(poster, recentNews);
        
        if (aiResult) {
          title = aiResult.title;
          desc = aiResult.desc;
          topic = aiResult.topic;
        } else {
          // Fallback to template
          const fallback = generateBrandPost(poster);
          title = fallback.title;
          desc = fallback.desc;
          topic = fallback.topic;
        }
      } else {
        const fallback = generateBrandPost(poster);
        title = fallback.title;
        desc = fallback.desc;
        topic = fallback.topic;
      }

      // Timestamp at generation time (small jitter so a batch orders
      // naturally): generated posts must land at the TOP of the feed.
      const now = new Date(Date.now() - Math.random() * 1000 * 60 * 30).toISOString();

      // Generated brand posts carry no video: a video is only attached when
      // it belongs to the post itself (its own enclosure or the video
      // embedded in its linked news article). Attaching stock/search
      // videos here produced irrelevant clips on the feed.
      const videoUrl: string | null = null;
      const imgUrl = await postImageUrl(topic, title);

      const postData = {
        author_id: `bot-${poster.handle}`,
        author_name: poster.name,
        author_username: poster.handle,
        author_from_color: poster.from,
        author_to_color: poster.to,
        author_logo: poster.logo,
        author_verified: poster.verified ?? false,
        body: `${title}\n\n${desc}\n\n${(poster.hashtags ?? []).slice(0, 3).join(" ")}`,
        topic,
        img_url: imgUrl,
        video_url: videoUrl,
        outlet: poster.name,
        source_link: `https://${poster.handle.toLowerCase()}.com`,
        created_at: now,
        like_count: Math.floor(Math.random() * 10000),
        repost_count: Math.floor(Math.random() * 1000),
        comment_count: Math.floor(Math.random() * 500),
      };

      const { data, error } = await (supabaseServer() ?? supabase)
        .from("posts")
        .insert(postData)
        .select()
        .single();

      if (error) {
        console.error("Insert error:", error);
        continue;
      }
      generated.push(data);
    }

    console.log("Generate: generated", generated.length);
    return NextResponse.json({ success: true, generated: generated.length, posts: generated });
  } catch (err) {
    console.error("Generate error:", err);
    return NextResponse.json({ error: "Failed to generate posts" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const count = Math.min(Math.max(parseInt(searchParams.get("count") || "5"), 1), 20);
  const posterNames = searchParams.get("posters")?.split(",");
  const useAI = searchParams.get("useAI") !== "false";

  const mockReq = new Request(req.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ count, posters: posterNames, useAI }),
  });

  return POST(mockReq as unknown as NextRequest);
}