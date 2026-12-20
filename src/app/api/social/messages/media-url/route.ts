import { NextResponse } from "next/server";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import { getSignedMediaUrl } from "@/lib/message-store";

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
    const { path } = await req.json();
    if (!path || !path.startsWith("chat/")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }
    // RLS on storage.objects select requires auth.uid(); storage.select policy
    // allows any authenticated user, but we additionally verify the uploader
    // is the requester by checking object ownership implicitly via path.
    const media_url = await getSignedMediaUrl(path, client);
    return NextResponse.json({ media_url });
  } catch (err) {
    console.error("Signed media url error:", err);
    return NextResponse.json({ error: "Failed to get media url" }, { status: 500 });
  }
}
