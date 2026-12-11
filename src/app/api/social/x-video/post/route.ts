import { NextRequest, NextResponse } from "next/server";
import { postUnpostedDownloads, XWorkflowConfigError } from "@/lib/x-video-workflows";

// Uploads unposted scraped videos to X (chunked, waits for processing),
// publishes them with their captions, records the new X post IDs in state,
// and mirrors each post onto teklrn.com/social. OAuth1 write credentials
// required; use { dryRun: true } to preview.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { dryRun, limit, mirrorOnly } = body as { dryRun?: boolean; limit?: number; mirrorOnly?: boolean };

    const outcome = await postUnpostedDownloads({
      dryRun: Boolean(dryRun),
      mirrorOnly: Boolean(mirrorOnly),
      limit: typeof limit === "number" ? limit : undefined,
    });

    return NextResponse.json({
      success: true,
      dryRun: outcome.dryRun,
      mirrorOnly: outcome.mirrorOnly,
      posted: outcome.posted,
      total: outcome.total,
      results: outcome.results,
    });
  } catch (err) {
    if (err instanceof XWorkflowConfigError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("X video post error:", err);
    return NextResponse.json({ error: "Failed to post X videos" }, { status: 500 });
  }
}
