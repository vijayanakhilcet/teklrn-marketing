-- OPTIONAL: let the key-free x-video mirror insert posts into /social
-- without a Supabase service-role key.
--
-- Why this exists: `posts` RLS only allows authenticated users to insert
-- their own posts, so the CLI/API mirror (anon key) is rejected with
-- "new row violates row-level security policy".
--
-- SECURITY TRADE-OFF: this policy allows ANYONE holding the public anon
-- key (it ships in the browser bundle) to insert rows that look like X
-- mirrors (outlet='X', source_link on x.com). There is no secret involved,
-- so the check is only a shape filter, not authentication. Spam/fake
-- "X mirror" posts are possible if the anon key is abused.
--
-- RECOMMENDED ALTERNATIVE (already supported by the code): keep this
-- policy closed and set SUPABASE_SERVICE_ROLE_KEY in .env.local / Vercel
-- (Dashboard -> Settings -> API -> service_role). The server/CLI client
-- then bypasses RLS only where the secret is present.
--
-- Run in the Supabase SQL editor only if you accept the trade-off above.

alter table public.posts enable row level security;

drop policy if exists "xvideo mirror insert" on public.posts;

create policy "xvideo mirror insert" on public.posts
  for insert
  with check (
    outlet = 'X'
    and source_link like 'https://x.com/%'
    and video_url is not null
  );
