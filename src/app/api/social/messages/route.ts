import { NextResponse } from "next/server";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import {
  fetchConversations,
  createDirectConversation,
  createGroupConversation,
  sendMessage,
} from "@/lib/message-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const client = supabaseRequest();
  if (!client) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  }
  const user = await getRequestUser(client);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || undefined;

  try {
    const conversations = await fetchConversations(user.id, client);
    let result = conversations;
    if (q) {
      const query = q.toLowerCase();
      result = conversations.filter(
        (c) =>
          (c.name ?? "").toLowerCase().includes(query) ||
          c.participants.some((p) => p.name.toLowerCase().includes(query) || (p.username ?? "").toLowerCase().includes(query))
      );
    }
    return NextResponse.json({ conversations: result });
  } catch (err) {
    console.error("List conversations error:", err);
    return NextResponse.json({ error: "Failed to load conversations" }, { status: 500 });
  }
}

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
    const { type, other_user_id, name, avatar_url, member_ids, message } = body as {
      type?: "direct" | "group";
      other_user_id?: string;
      name?: string;
      avatar_url?: string | null;
      member_ids?: string[];
      message?: {
        message_type: "text" | "image" | "voice" | "system";
        content?: string | null;
        media_url?: string | null;
        media_duration_sec?: number | null;
      };
    };

    if (type === "group") {
      if (!name || !member_ids || !member_ids.includes(user.id)) {
        return NextResponse.json({ error: "Invalid group request" }, { status: 400 });
      }
      const { conversationId } = await createGroupConversation(
        {
          creator_id: user.id,
          name,
          avatar_url: avatar_url ?? null,
          member_ids: member_ids as string[],
        },
        client
      );
      if (message) {
        await sendMessage({
          conversation_id: conversationId,
          sender_id: user.id,
          ...message,
        }, client);
      }
      return NextResponse.json({ conversationId });
    }

    // default: direct conversation
    if (!other_user_id || other_user_id === user.id) {
      return NextResponse.json({ error: "Invalid user" }, { status: 400 });
    }
    const { conversationId, messageId } = await createDirectConversation(
      {
        creator_id: user.id,
        other_user_id,
        firstMessage: message,
      },
      client
    );
    return NextResponse.json({ conversationId, messageId });
  } catch (err) {
    console.error("Create conversation error:", err);
    return NextResponse.json({ error: "Failed to create conversation" }, { status: 500 });
  }
}
