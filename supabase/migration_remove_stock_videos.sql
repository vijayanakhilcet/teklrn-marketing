-- Remove irrelevant stock videos from existing /social posts.
--
-- The feed previously attached generic stock MP4s (W3C/W3Schools sample
-- clips) to posts by topic/seed. Those videos have nothing to do with the
-- posts showing them, so null them out. Going forward a post only carries
-- a video when it truly belongs to that post (its own source enclosure, or
-- an X video brought in by the x-video scrape -> post pipeline, which
-- stores the real X variant URL in video_url).
--
-- Run in the Supabase SQL editor. Safe to re-run.

alter table public.posts add column if not exists video_url text;
alter table public.posts add column if not exists img_url text default '';

update public.posts
set video_url = null
where video_url is not null
  and (
    video_url like '%w3.org%'
    or video_url like '%w3schools.com%'
    or video_url like '%mov_bbb%'
    or video_url like '%movie_300%'
    or video_url like '%/sintel/%'
    or video_url like '%/bunny/%'
  );
