This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## X video workflows (`/social`)

Posts on `/social` only carry a video when it belongs to that post (its own
source enclosure, or an X video brought in by this pipeline). Generic stock
videos are never attached.

- **Scrape** — highest-bitrate MP4 variants from X post URLs/accounts are
  saved locally (`data/x-videos/`) and recorded in Supabase
  `x_video_downloads` (source post ID, author, caption, resolution, bitrate,
  file path/size, status). Duplicates are skipped.
- **Post** — unposted downloads are uploaded to X via chunked media upload
  (waiting for processing), published with their caption, recorded in
  `x_video_posts`, and mirrored onto `/social`.
- **Delete** — tracked or raw X post IDs are deleted from the authenticated
  account; the mirrored `/social` post and local video file are cleaned up.

```bash
npm run x-video -- scrape --dry-run --url https://x.com/NASA/status/1234567890123456789
npm run x-video -- scrape --url https://x.com/SpaceX --max-results 20
npm run x-video -- post --dry-run
npm run x-video -- post
npm run x-video -- delete --dry-run --id 1234567890123456789
npm run x-video -- delete --confirm-delete --id 1234567890123456789
```

Equivalent API routes: `POST /api/social/x-video/{scrape,post,delete}` with
`{ dryRun }` / `{ confirmDelete }` flags. Live deletes require explicit
confirmation. Posting/deleting needs OAuth 1.0a credentials
(`X_VIDEO_API_KEY`, `X_VIDEO_API_SECRET`, `X_VIDEO_ACCESS_TOKEN`,
`X_VIDEO_ACCESS_TOKEN_SECRET`); scraping can use `X_VIDEO_BEARER_TOKEN`
(read-only). Run `supabase/migration_add_x_video_tables.sql` and
`supabase/migration_remove_stock_videos.sql` in the Supabase SQL editor.
See `.env.local.example` for all variables. The CLI falls back to `yt-dlp`
(when installed) for single-post downloads if X API credentials are absent.

**Credential-free scraping:** without any X API credentials, `scrape` still
works — account videos are discovered via the public llms.ink reader pages
and downloaded with `yt-dlp` (`npm run x-video -- scrape --interests
--max-results 2`). `post --mirror-only` publishes scraped videos to
`/social` without posting to X; that insert needs either
`SUPABASE_SERVICE_ROLE_KEY` (recommended) or the opt-in
`supabase/migration_allow_xvideo_mirror_inserts.sql` policy. Posting *to X*
itself has no supported key-free method — it requires the OAuth 1.0a
credentials above.

**Key-free X posting via browser automation** (`npm run x-video-browser`):
drives your own logged-in X session in headed Chrome/Edge (Playwright,
persistent profile in `data/browser-profile/`, gitignored). First run
`login` once and sign in manually in the window; then `scrape` (visits
`/media` tabs), `post` (web composer: attach → caption → Post), and
`delete` (needs `--confirm-delete`) reuse that session and record state
exactly like the API path. Risks: X prohibits web-client automation and
may flag/limit accounts, and UI changes break selectors — keep volumes
small. The OAuth/API path above remains the supported method.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
