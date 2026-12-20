import { NextResponse } from "next/server";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import { getSignedUploadUrl } from "@/lib/message-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const client = supabaseRequest();
  if (!client) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  }
  const user = await getRequestUser(client);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { filename, contentType } = body as {
      filename: string;
      contentType: string;
    };

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "audio/webm",
      "audio/ogg",
      "audio/mp4",
      "video/mp4",
    ];
    if (!filename || !contentType || !allowed.includes(contentType)) {
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
    }

    const { url, path } = await getSignedUploadUrl(filename, client);
    return NextResponse.json({ url, path });
  } catch (err) {
    console.error("Signed upload url error:", err);
    return NextResponse.json({ error: "Failed to get upload url" }, { status: 500 });
  }
}
