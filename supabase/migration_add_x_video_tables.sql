-- X Video tracking tables for teklrn.com/social
-- Tracks downloaded X videos (x_video_downloads) and posts created from
-- them on X + mirrored onto teklrn.com/social (x_video_posts).
-- Run in the Supabase SQL editor (equals supabase/schema.sql companion).

create table if not exists public.x_video_downloads (
  id uuid primary key default gen_random_uuid(),
  source_url text not null,
  source_post_id text,
  author text,
  caption text,
  resolution text,
  bitrate integer,
  file_path text,
  file_size integer,
  video_url text,
  status text not null default 'pending',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- For databases created before video_url existed.
alter table public.x_video_downloads add column if not exists video_url text;

create index if not exists x_video_downloads_source_url_idx on public.x_video_downloads (source_url);
create index if not exists x_video_downloads_source_post_id_idx on public.x_video_downloads (source_post_id);
create index if not exists x_video_downloads_status_idx on public.x_video_downloads (status);

create table if not exists public.x_video_posts (
  id uuid primary key default gen_random_uuid(),
  x_post_id text,
  download_id uuid references public.x_video_downloads(id) on delete set null,
  social_post_id uuid references public.posts(id) on delete set null,
  caption text not null,
  media_id text,
  status text not null default 'pending',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- For databases created before social_post_id existed.
alter table public.x_video_posts add column if not exists social_post_id uuid references public.posts(id) on delete set null;

create index if not exists x_video_posts_x_post_id_idx on public.x_video_posts (x_post_id);
create index if not exists x_video_posts_download_id_idx on public.x_video_posts (download_id);
create index if not exists x_video_posts_social_post_id_idx on public.x_video_posts (social_post_id);
create index if not exists x_video_posts_status_idx on public.x_video_posts (status);

-- RLS
alter table public.x_video_downloads enable row level security;
alter table public.x_video_posts enable row level security;

drop policy if exists "read x_video_downloads" on public.x_video_downloads;
drop policy if exists "read x_video_posts" on public.x_video_posts;
drop policy if exists "insert x_video_downloads" on public.x_video_downloads;
drop policy if exists "insert x_video_posts" on public.x_video_posts;
drop policy if exists "update x_video_downloads" on public.x_video_downloads;
drop policy if exists "update x_video_posts" on public.x_video_posts;

create policy "read x_video_downloads" on public.x_video_downloads for select using (true);
create policy "read x_video_posts" on public.x_video_posts for select using (true);
create policy "insert x_video_downloads" on public.x_video_downloads for insert with check (true);
create policy "insert x_video_posts" on public.x_video_posts for insert with check (true);
create policy "update x_video_downloads" on public.x_video_downloads for update using (true);
create policy "update x_video_posts" on public.x_video_posts for update using (true);
