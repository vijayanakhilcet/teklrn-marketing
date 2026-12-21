import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const key = process.env.INDEXNOW_API_KEY;
  if (!key) {
    return new NextResponse("Not configured", { status: 404 });
  }
  return new NextResponse(`${key}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}