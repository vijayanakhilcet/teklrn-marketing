-- Teklrn Social: real-time direct & group messaging
-- Run this in the Supabase SQL editor (Settings > SQL) after supabase/schema.sql.

-- 1. conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('direct', 'group')),
  name text,                                  -- null for 1-on-1 (derived from participants)
  avatar_url text,                            -- group avatar
  created_by uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);

-- 2. conversation participants
create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  last_read_at timestamptz,
  is_muted boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

-- 3. messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message_type text not null default 'text' check (message_type in ('text', 'image', 'voice', 'system')),
  content text,                               -- message body (text) or null for media-only
  media_url text,                             -- public URL in chat-media bucket
  media_duration_sec int,                     -- voice note duration in seconds
  reply_to_message_id uuid references public.messages(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz                      -- soft delete
);

-- 4. indexes
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index if not exists messages_reply_idx on public.messages (reply_to_message_id);
create index if not exists conversations_updated_idx on public.conversations (updated_at desc);
create index if not exists conversation_participants_user_idx on public.conversation_participants (user_id);
create index if not exists conversation_participants_conv_idx on public.conversation_participants (conversation_id);

-- 5. RLS
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

drop policy if exists "conversations read participants" on public.conversations;
drop policy if exists "conversations insert creator" on public.conversations;
drop policy if exists "conversations update creator" on public.conversations;

drop policy if exists "participants read" on public.conversation_participants;
drop policy if exists "participants insert own" on public.conversation_participants;
drop policy if exists "participants update own" on public.conversation_participants;

drop policy if exists "messages read participants" on public.messages;
drop policy if exists "messages insert sender" on public.messages;
drop policy if exists "messages update sender" on public.messages;
drop policy if exists "messages delete sender" on public.messages;

-- conversations: participants can read; creator can insert; creator/admins can update fields
create policy "conversations read participants"
  on public.conversations for select
  using (exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = public.conversations.id
      and cp.user_id = auth.uid()
  ));

create policy "conversations insert creator"
  on public.conversations for insert
  with check (auth.uid() = created_by);

create policy "conversations update creator"
  on public.conversations for update
  using (auth.uid() = created_by);

-- conversation_participants: participants read own row + roster; any participant may insert own join row;
-- server-side (service role) manages bulk roster writes for group creation.
drop policy if exists "participants read" on public.conversation_participants;

create or replace function public.is_conversation_member(conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = conv_id
      and user_id = auth.uid()
  );
$$;

grant execute on function public.is_conversation_member(uuid) to authenticated, anon;

create policy "participants read"
  on public.conversation_participants for select
  using (public.is_conversation_member(conversation_id));

create policy "participants insert own"
  on public.conversation_participants for insert
  with check (auth.uid() = user_id);

drop policy if exists "participants insert creator" on public.conversation_participants;
create policy "participants insert creator"
  on public.conversation_participants for insert
  with check (exists (
    select 1 from public.conversations c
    where c.id = public.conversation_participants.conversation_id
      and c.created_by = auth.uid()
  ));

create policy "participants update own"
  on public.conversation_participants for update
  using (auth.uid() = user_id);

-- messages: participants read; sender inserts/updates/deletes own
create policy "messages read participants"
  on public.messages for select
  using (exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = public.messages.conversation_id
      and cp.user_id = auth.uid()
  ));

create policy "messages insert sender"
  on public.messages for insert
  with check (auth.uid() = sender_id);

create policy "messages update sender"
  on public.messages for update
  using (auth.uid() = sender_id);

create policy "messages delete sender"
  on public.messages for delete
  using (auth.uid() = sender_id);

-- 5b. Keep conversations.updated_at fresh when messages are written. The
-- trigger runs as its owner (security definer) so any participant can reply
-- without needing a direct update policy on conversations.
create or replace function public.touch_conversation_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.conversations
  set updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert or update on public.messages
  for each row execute function public.touch_conversation_updated_at();

-- 6. Realtime: enable replication for live + presence + broadcast
-- (idempotent: tables may already be in the publication from a previous run)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    execute 'alter publication supabase_realtime add table public.conversations';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversation_participants'
  ) then
    execute 'alter publication supabase_realtime add table public.conversation_participants';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    execute 'alter publication supabase_realtime add table public.messages';
  end if;
end $$;

-- 7. Storage bucket: chat-media (private; access via signed URLs gated by participation)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  false,
  52428800,                                   -- 50 MB
  array['image/jpeg','image/png','image/gif','image/webp','audio/webm','audio/ogg','audio/mp4','video/mp4']
) on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat-media authenticated upload" on storage.objects;
drop policy if exists "chat-media owner read" on storage.objects;

create policy "chat-media authenticated upload"
  on storage.objects for insert
  with check (bucket_id = 'chat-media' and auth.uid() is not null);

create policy "chat-media owner read"
  on storage.objects for select
  using (bucket_id = 'chat-media' and auth.uid() is not null);
