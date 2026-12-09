-- Add missing columns to posts table for branded content
alter table public.posts
  add column if not exists author_id text,
  add column if not exists author_name text,
  add column if not exists author_username text,
  add column if not exists author_from_color text,
  add column if not exists author_to_color text,
  add column if not exists author_logo text,
  add column if not exists author_verified boolean default false,
  add column if not exists img_url text default '',
  add column if not exists video_url text,
  add column if not exists outlet text,
  add column if not exists source_link text,
  add column if not exists like_count integer default 0,
  add column if not exists repost_count integer default 0,
  add column if not exists comment_count integer default 0;

-- Allow anon inserts for branded posts (bypass RLS for service role)
-- Run this if using service role key, or adjust policies as needed