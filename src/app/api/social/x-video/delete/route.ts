import { NextRequest, NextResponse } from "next/server";
import { deletePosts, XWorkflowConfigError } from "@/lib/x-video-workflows";

// Deletes X posts by local state ID, tracked X post ID, or raw X post ID.
// Live deletes REQUIRE confirmDelete:true (CLI: --confirm-delete); use
// dryRun:true to preview. On confirmed deletion the mirrored
// teklrn.com/social post and any local video file are cleaned up too.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { postIds, confirmDelete, dryRun } = body as {
      postIds?: unknown;
      confirmDelete?: boolean;
      dryRun?: boolean;
    };

    if (!Array.isArray(postIds) || postIds.length === 0 || postIds.some((p) => typeof p !== "string")) {
      return NextResponse.json({ error: "Missing required field: postIds (array of state/X post IDs)" }, { status: 400 });
    }

    const outcome = await deletePosts(postIds as string[], {
      dryRun: Boolean(dryRun),
      confirmDelete: Boolean(confirmDelete),
    });

    return NextResponse.json({
      success: true,
      dryRun: outcome.dryRun,
      deleted: outcome.deleted,
      total: outcome.total,
      results: outcome.results,
    });
  } catch (err) {
    if (err instanceof XWorkflowConfigError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("X video delete error:", err);
    return NextResponse.json({ error: "Failed to delete X posts" }, { status: 500 });
  }
}
