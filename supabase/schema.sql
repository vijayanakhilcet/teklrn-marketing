create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'New User',
  username text unique,
  from_color text not null default '#3b82f6',
  to_color text not null default '#9b72f2',
  interests text[] not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), null)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles(id) on delete cascade,
  topic text not null default 'World',
  img text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

create table if not exists public.likes (
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  primary key (post_id, user_id)
);

create table if not exists public.reposts (
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  primary key (post_id, user_id)
);

create table if not exists public.follows (
  follower uuid references public.profiles(id) on delete cascade,
  following uuid references public.profiles(id) on delete cascade,
  primary key (follower, following)
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.reposts enable row level security;
alter table public.follows enable row level security;

drop policy if exists "read profiles" on public.profiles;
drop policy if exists "read posts" on public.posts;
drop policy if exists "read comments" on public.comments;
drop policy if exists "read likes" on public.likes;
drop policy if exists "read reposts" on public.reposts;
drop policy if exists "read follows" on public.follows;
drop policy if exists "insert own profile" on public.profiles;
drop policy if exists "update own profile" on public.profiles;
drop policy if exists "insert own posts" on public.posts;
drop policy if exists "delete own posts" on public.posts;
drop policy if exists "insert own comments" on public.comments;
drop policy if exists "delete own comments" on public.comments;
drop policy if exists "insert own likes" on public.likes;
drop policy if exists "delete own likes" on public.likes;
drop policy if exists "insert own reposts" on public.reposts;
drop policy if exists "delete own reposts" on public.reposts;
drop policy if exists "insert own follows" on public.follows;
drop policy if exists "delete own follows" on public.follows;

create policy "read profiles" on public.profiles for select using (true);
create policy "read posts" on public.posts for select using (true);
create policy "read comments" on public.comments for select using (true);
create policy "read likes" on public.likes for select using (true);
create policy "read reposts" on public.reposts for select using (true);
create policy "read follows" on public.follows for select using (true);

create policy "insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "update own profile" on public.profiles for update using (auth.uid() = id);

create policy "insert own posts" on public.posts for insert with check (auth.uid() = author);
create policy "delete own posts" on public.posts for delete using (auth.uid() = author);
create policy "insert own comments" on public.comments for insert with check (auth.uid() = author);
create policy "delete own comments" on public.comments for delete using (auth.uid() = author);

create policy "insert own likes" on public.likes for insert with check (auth.uid() = user_id);
create policy "delete own likes" on public.likes for delete using (auth.uid() = user_id);
create policy "insert own reposts" on public.reposts for insert with check (auth.uid() = user_id);
create policy "delete own reposts" on public.reposts for delete using (auth.uid() = user_id);
create policy "insert own follows" on public.follows for insert with check (auth.uid() = follower);
create policy "delete own follows" on public.follows for delete using (auth.uid() = follower);