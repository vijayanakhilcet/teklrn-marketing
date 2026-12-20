import { NextResponse } from "next/server";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import {
  fetchMessages,
  sendMessage,
} from "@/lib/message-store";

export const dynamic = "force-dynamic";

export async function GET(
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
  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 100);
  const cursor = searchParams.get("cursor") || undefined;

  try {
    const { messages, nextCursor } = await fetchMessages(
      conversationId,
      user.id,
      client,
      limit,
      cursor
    );
    return NextResponse.json({ messages, nextCursor });
  } catch (err) {
    console.error("Fetch messages error:", err);
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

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
    const body = await req.json();
    const { message_type, content, media_url, media_duration_sec, reply_to_message_id } = body as {
      message_type: "text" | "image" | "voice" | "system";
      content?: string | null;
      media_url?: string | null;
      media_duration_sec?: number | null;
      reply_to_message_id?: string | null;
    };

    if (!message_type) {
      return NextResponse.json({ error: "message_type required" }, { status: 400 });
    }

    const { id } = await sendMessage({
      conversation_id: conversationId,
      sender_id: user.id,
      message_type,
      content: content ?? null,
      media_url: media_url ?? null,
      media_duration_sec: media_duration_sec ?? null,
      reply_to_message_id: reply_to_message_id ?? null,
    }, client);

    return NextResponse.json({ id, conversationId });
  } catch (err) {
    console.error("Send message error:", err);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
