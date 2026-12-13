import { NextResponse } from "next/server";
import { fetchArticleVideos } from "@/lib/article-video-server";

// Server-side article fetcher: news article pages block browser CORS, so
// the client posts article URLs here and gets each article's OWN embedded
// video back (direct file or YouTube/Vimeo/Dailymotion embed URL).
// SSRF guards, timeouts and caching live in @/lib/article-video-server.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_URLS = 20;

export async function POST(req: Request) {
  let urls: string[];
  try {
    const body = (await req.json()) as { urls?: unknown };
    if (!Array.isArray(body.urls)) {
      return NextResponse.json({ error: "urls[] required" }, { status: 400 });
    }
    urls = Array.from(new Set(body.urls.filter((u): u is string => typeof u === "string"))).slice(0, MAX_URLS);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  const videos = await fetchArticleVideos(urls);
  return NextResponse.json({ videos });
}
