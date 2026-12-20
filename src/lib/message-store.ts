import { supabaseServer } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Conversation = {
  id: string;
  type: "direct" | "group";
  name: string | null;
  avatar_url: string | null;
  created_by: string;
  updated_at: string;
};

export type ConversationWithMeta = Conversation & {
  participants: ProfileMin[];
  participantCount: number;
  lastMessage: MessageView | null;
  unreadCount: number;
  isMuted: boolean;
  myRole: string | null;
};

export type ProfileMin = {
  id: string;
  name: string;
  username: string | null;
  from_color: string;
  to_color: string;
};

export type MessageView = {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: "text" | "image" | "voice" | "system";
  content: string | null;
  media_url: string | null;
  media_duration_sec: number | null;
  reply_to_message_id: string | null;
  created_at: string;
  deleted_at: string | null;
  sender: ProfileMin;
  reply_to: MessageView | null;
};

function needWrite() {
  const client = supabaseServer();
  if (!client) throw new Error("Supabase is not configured.");
  return client;
}

async function loadProfiles(
  ids: string[],
  db: SupabaseClient
): Promise<ProfileMin[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const { data } = await db
    .from("profiles")
    .select("id, name, username, from_color, to_color")
    .in("id", unique);
  const rows = (data ?? []) as Array<{
    id: string;
    name: string;
    username: string | null;
    from_color: string;
    to_color: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    username: r.username,
    from_color: r.from_color,
    to_color: r.to_color,
  }));
}

export async function fetchConversations(
  uid: string,
  db: SupabaseClient
): Promise<ConversationWithMeta[]> {
  const { data: convs, error } = await db
    .from("conversation_participants")
    .select(
      `conversation_id, role, is_muted, last_read_at, joined_at,
       conversations!conversation_participants_conversation_id_fkey (
         id, type, name, avatar_url, created_by, updated_at
       )`
    )
    .eq("user_id", uid);

  if (error) throw error;
  const rows = (convs ?? []) as Array<{
    conversation_id: string;
    role: string;
    is_muted: boolean;
    last_read_at: string | null;
    conversations: Array<{
      id: string;
      type: string;
      name: string | null;
      avatar_url: string | null;
      created_by: string;
      updated_at: string;
    }> | null;
  }>;

  const conversationRows = rows
    .filter((r) => r.conversations && r.conversations.length > 0)
    .map((r) => {
      const c = r.conversations![0];
      return {
        id: c.id,
        type: c.type as "direct" | "group",
        name: c.name,
        avatar_url: c.avatar_url,
        created_by: c.created_by,
        updated_at: c.updated_at,
        myRole: r.role,
        isMuted: r.is_muted,
        lastReadAt: r.last_read_at,
      };
    });

  if (conversationRows.length === 0) return [];

  const convIds = conversationRows.map((c) => c.id);

  const { data: msgs } = await db
    .from("messages")
    .select("id, conversation_id, sender_id, message_type, content, media_url, media_duration_sec, reply_to_message_id, created_at, deleted_at")
    .in("conversation_id", convIds)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const messageRows = (msgs ?? []) as Array<{
    id: string;
    conversation_id: string;
    sender_id: string;
    message_type: string;
    content: string | null;
    media_url: string | null;
    media_duration_sec: number | null;
    reply_to_message_id: string | null;
    created_at: string;
    deleted_at: string | null;
  }>;

  const lastByConv = new Map<string, typeof messageRows[0]>();
  for (const m of messageRows) {
    if (!lastByConv.has(m.conversation_id)) lastByConv.set(m.conversation_id, m);
  }

  const { data: unreadRows } = await db
    .from("messages")
    .select("conversation_id, created_at, sender_id")
    .in("conversation_id", convIds)
    .is("deleted_at", null);

  const unreadMessages = (unreadRows ?? []) as Array<{
    conversation_id: string;
    created_at: string;
    sender_id: string;
  }>;

  const { data: parts } = await db
    .from("conversation_participants")
    .select("conversation_id, user_id")
    .in("conversation_id", convIds);

  const participantsRows = (parts ?? []) as Array<{
    conversation_id: string;
    user_id: string;
  }>;

  const partsByConv = new Map<string, string[]>();
  for (const p of participantsRows) {
    const arr = partsByConv.get(p.conversation_id) ?? [];
    arr.push(p.user_id);
    partsByConv.set(p.conversation_id, arr);
  }

  const allUserIds = new Set<string>();
  for (const arr of partsByConv.values()) arr.forEach((id) => allUserIds.add(id));
  allUserIds.add(uid);
  const profiles = await loadProfiles(Array.from(allUserIds), db);
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  return Promise.all(
    conversationRows.map(async (c) => {
      const last = lastByConv.get(c.id);
      const participantIds = partsByConv.get(c.id) ?? [];
      const participants = participantIds.map((id) => profileById.get(id)!).filter(Boolean);
      const myLastRead = c.lastReadAt ? new Date(c.lastReadAt).getTime() : 0;
      let unread = 0;
      for (const m of unreadMessages) {
        if (m.conversation_id !== c.id) continue;
        if (m.sender_id === uid) continue;
        if (new Date(m.created_at).getTime() > myLastRead) unread++;
      }
      const lastMessage = last ? await buildMessageView(last, profileById, db) : null;
      return {
        id: c.id,
        type: c.type,
        name: c.name,
        avatar_url: c.avatar_url,
        created_by: c.created_by,
        updated_at: c.updated_at,
        participants,
        participantCount: participants.length,
        lastMessage,
        unreadCount: unread,
        isMuted: c.isMuted,
        myRole: c.myRole,
      };
    })
  );
}

async function buildMessageView(
  row: {
    id: string;
    conversation_id: string;
    sender_id: string;
    message_type: string;
    content: string | null;
    media_url: string | null;
    media_duration_sec: number | null;
    reply_to_message_id: string | null;
    created_at: string;
    deleted_at: string | null;
  },
  profileById: Map<string, ProfileMin>,
  db: SupabaseClient
): Promise<MessageView> {
  const sender = profileById.get(row.sender_id) ?? {
    id: row.sender_id,
    name: "Unknown",
    username: null,
    from_color: "#3b82f6",
    to_color: "#9b72f2",
  };
  let replyTo: MessageView | null = null;
  if (row.reply_to_message_id) {
    const { data: r } = await db
      .from("messages")
      .select("id, conversation_id, sender_id, message_type, content, media_url, media_duration_sec, reply_to_message_id, created_at, deleted_at")
      .eq("id", row.reply_to_message_id)
      .single();
    if (r) {
      replyTo = {
        id: r.id,
        conversation_id: r.conversation_id,
        sender_id: r.sender_id,
        message_type: r.message_type as MessageView["message_type"],
        content: r.content,
        media_url: r.media_url,
        media_duration_sec: r.media_duration_sec,
        reply_to_message_id: r.reply_to_message_id,
        created_at: r.created_at,
        deleted_at: r.deleted_at,
        sender: profileById.get(r.sender_id) ?? { id: r.sender_id, name: "Unknown", username: null, from_color: "#3b82f6", to_color: "#9b72f2" },
        reply_to: null,
      };
    }
  }
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_id: row.sender_id,
    message_type: row.message_type as MessageView["message_type"],
    content: row.content,
    media_url: row.media_url,
    media_duration_sec: row.media_duration_sec,
    reply_to_message_id: row.reply_to_message_id,
    created_at: row.created_at,
    deleted_at: row.deleted_at,
    sender,
    reply_to: replyTo,
  };
}

export async function fetchMessages(
  conversationId: string,
  uid: string,
  db: SupabaseClient,
  limit = 50,
  cursor?: string
): Promise<{ messages: MessageView[]; nextCursor: string | null }> {
  let q = db
    .from("messages")
    .select("id, conversation_id, sender_id, message_type, content, media_url, media_duration_sec, reply_to_message_id, created_at, deleted_at")
    .eq("conversation_id", conversationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (cursor) q = q.gt("created_at", cursor);

  const { data } = await q;
  const rows = (data ?? []) as Array<{
    id: string;
    conversation_id: string;
    sender_id: string;
    message_type: string;
    content: string | null;
    media_url: string | null;
    media_duration_sec: number | null;
    reply_to_message_id: string | null;
    created_at: string;
    deleted_at: string | null;
  }>;

  const profileIds = new Set<string>(rows.map((r) => r.sender_id));
  rows.forEach((r) => { if (r.reply_to_message_id) profileIds.add(r.sender_id); });
  const profiles = await loadProfiles(Array.from(profileIds), db);
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  const messages: MessageView[] = [];
  for (const row of rows) {
    messages.push(await buildMessageView(row, profileById, db));
  }

  let nextCursor: string | null = null;
  if (messages.length === limit) {
    nextCursor = messages[messages.length - 1].created_at;
  }
  return { messages, nextCursor };
}

export async function sendMessage(
  input: {
    conversation_id: string;
    sender_id: string;
    message_type: "text" | "image" | "voice" | "system";
    content?: string | null;
    media_url?: string | null;
    media_duration_sec?: number | null;
    reply_to_message_id?: string | null;
  },
  db: SupabaseClient
): Promise<{ id: string }> {
  const { data, error } = await db
    .from("messages")
    .insert({
      conversation_id: input.conversation_id,
      sender_id: input.sender_id,
      message_type: input.message_type,
      content: input.content ?? null,
      media_url: input.media_url ?? null,
      media_duration_sec: input.media_duration_sec ?? null,
      reply_to_message_id: input.reply_to_message_id ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { id: (data as { id: string }).id };
}

export async function createDirectConversation(
  input: {
    creator_id: string;
    other_user_id: string;
    firstMessage?: {
      message_type: "text" | "image" | "voice" | "system";
      content?: string | null;
      media_url?: string | null;
      media_duration_sec?: number | null;
    };
  },
  db: SupabaseClient = needWrite()
): Promise<{ conversationId: string; messageId?: string }> {
  const { data: existing } = await db
    .from("conversation_participants")
    .select("conversation_id")
    .eq("user_id", input.creator_id);

  const existingRows = (existing ?? []) as Array<{ conversation_id: string }>;
  let conversationId: string | undefined;

  for (const row of existingRows) {
    const { data: otherPart } = await db
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", row.conversation_id)
      .eq("user_id", input.other_user_id)
      .single();
    if (otherPart) {
      conversationId = row.conversation_id;
      break;
    }
  }

  if (!conversationId) {
    const { data: conv, error: convErr } = await db
      .from("conversations")
      .insert({ type: "direct", created_by: input.creator_id })
      .select("id")
      .single();
    if (convErr) throw convErr;
    conversationId = conv.id;

    const { error: creatorErr } = await db.from("conversation_participants").insert({
      conversation_id: conversationId,
      user_id: input.creator_id,
      role: "admin",
    });
    if (creatorErr) throw creatorErr;

    const { error: otherErr } = await db.from("conversation_participants").insert({
      conversation_id: conversationId,
      user_id: input.other_user_id,
      role: "member",
    });
    if (otherErr) throw otherErr;
  }

  let messageId: string | undefined;
  if (input.firstMessage) {
    const { id } = await sendMessage({
      conversation_id: conversationId!,
      sender_id: input.creator_id,
      ...input.firstMessage,
    }, db);
    messageId = id;
  }

  return { conversationId: conversationId!, messageId };
}

export async function createGroupConversation(
  input: {
    creator_id: string;
    name: string;
    avatar_url?: string | null;
    member_ids: string[];
  },
  db: SupabaseClient = needWrite()
): Promise<{ conversationId: string }> {
  const { data: conv, error: convErr } = await db
    .from("conversations")
    .insert({
      type: "group",
      name: input.name,
      avatar_url: input.avatar_url ?? null,
      created_by: input.creator_id,
    })
    .select("id")
    .single();
  if (convErr) throw convErr;
  const conversationId = conv.id;

  const now = new Date().toISOString();
  const { error: creatorErr } = await db.from("conversation_participants").insert({
    conversation_id: conversationId,
    user_id: input.creator_id,
    role: "admin",
    joined_at: now,
  });
  if (creatorErr) throw creatorErr;

  const otherRows = input.member_ids
    .filter((userId) => userId !== input.creator_id)
    .map((userId) => ({
      conversation_id: conversationId,
      user_id: userId,
      role: "member" as const,
      joined_at: now,
    }));
  if (otherRows.length > 0) {
    const { error: pErr } = await db.from("conversation_participants").insert(otherRows);
    if (pErr) throw pErr;
  }

  return { conversationId };
}

export async function markRead(
  conversationId: string,
  uid: string,
  db: SupabaseClient
): Promise<void> {
  await db
    .from("conversation_participants")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", uid);
}

export async function getSignedUploadUrl(
  filename: string,
  db: SupabaseClient = needWrite()
): Promise<{ url: string; path: string }> {
  const path = `chat/${Date.now()}-${Math.random().toString(36).slice(2)}/${filename}`;
  const { data, error } = await db.storage.from("chat-media").createSignedUploadUrl(path);
  if (error) throw error;
  return { url: data.signedUrl, path };
}

export async function getSignedMediaUrl(
  path: string,
  db: SupabaseClient = needWrite()
): Promise<string> {
  const { data } = await db.storage.from("chat-media").createSignedUrl(path, 3600);
  return data?.signedUrl || path;
}

export async function searchUsers(
  query: string,
  uid: string,
  db: SupabaseClient,
  limit = 20
): Promise<ProfileMin[]> {
  const q = (query || "").trim();
  let queryBuilder = db
    .from("profiles")
    .select("id, name, username, from_color, to_color")
    .order("name", { ascending: true })
    .limit(limit);
  if (q) {
    queryBuilder = queryBuilder.or(`name.ilike.%${q}%,username.ilike.%${q}%`);
  }
  const { data } = await queryBuilder;
  const rows = (data ?? []) as ProfileMin[];
  return rows.filter((p) => p.id !== uid);
}
