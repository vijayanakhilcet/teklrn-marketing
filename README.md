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

## Videos on `/social` (from news sites)

Posts on `/social` only carry a video when it belongs to that post. Videos
come from the news sites themselves, in this order:

1. **RSS enclosure / embedded player** in the feed item (YouTube/Vimeo
   embed or direct MP4/WebM file).
2. **The linked news article page** — `POST /api/social/article-video`
   fetches each article server-side (article pages block browser CORS),
   extracts the video embedded in that article (`og:video`, JSON-LD
   `VideoObject`, `<video>`/`<source>`, or a YouTube/Vimeo/Dailymotion
   iframe), and attaches it. The route is SSRF-guarded (http(s) only, no
   private/loopback targets, DNS + redirect re-checked, 1.2 MB read cap).
3. **Reddit's own media** for Reddit posts.
4. **Related free-archive video** (Wikimedia Commons / Internet Archive)
   strictly matched to the post title, when the article has no video.

Generic stock videos are never attached. Run
`supabase/migration_remove_stock_videos.sql` in the Supabase SQL editor to
null out any legacy stock `video_url`s.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
