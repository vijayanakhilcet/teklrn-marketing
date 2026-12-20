import { NextResponse } from "next/server";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import { markRead } from "@/lib/message-store";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ conversationId: string }> }
) {
  const client = supabaseRequest();
  if (!client) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  }
  const user = await getRequestUser(client);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { conversationId } = await params;
  try {
    await markRead(conversationId, user.id, client);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Mark read error:", err);
    return NextResponse.json({ error: "Failed to mark read" }, { status: 500 });
  }
}
