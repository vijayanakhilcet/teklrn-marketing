import { NextRequest, NextResponse } from "next/server";
import { scrapeXVideos } from "@/lib/x-video-scraper";

// Server-side scrape: resolves the highest-bitrate MP4 + metadata and records
// it in Supabase state. Files are not written to the server disk (ephemeral
// on Vercel) — use the CLI (scripts/x-video.ts) to save MP4s locally.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { urls, dryRun } = body as { urls?: unknown; dryRun?: boolean };

    if (!Array.isArray(urls) || urls.length === 0 || urls.some((u) => typeof u !== "string")) {
      return NextResponse.json({ error: "Missing required field: urls (array of X post/account URLs)" }, { status: 400 });
    }

    const results = await scrapeXVideos(urls as string[], { dryRun: Boolean(dryRun) });

    return NextResponse.json({
      success: true,
      dryRun: Boolean(dryRun),
      completed: results.filter((r) => r.status === "completed").length,
      failed: results.filter((r) => r.status === "failed").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      planned: results.filter((r) => r.status === "planned").length,
      total: results.length,
      results: results.map((r) => ({
        id: r.id,
        sourceUrl: r.sourceUrl,
        sourcePostId: r.sourcePostId,
        author: r.author,
        caption: r.caption,
        resolution: r.resolution,
        bitrate: r.bitrate,
        videoUrl: r.videoUrl,
        filePath: r.filePath,
        fileSize: r.fileSize,
        status: r.status,
        error: r.error,
        warning: r.warning,
        persisted: r.persisted,
      })),
    });
  } catch (err) {
    console.error("X video scrape error:", err);
    return NextResponse.json({ error: "Failed to scrape X videos" }, { status: 500 });
  }
}
