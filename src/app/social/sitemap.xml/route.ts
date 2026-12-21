import { fetchRecentPosts, fetchRecentProfiles, SITE_URL, type PublicPost } from "@/lib/social-public";

export const dynamic = "force-dynamic";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const lastModified = new Date().toUTCString();

  let posts: PublicPost[] = [];
  let profiles: { username: string | null }[] = [];
  try {
    [posts, profiles] = await Promise.all([
      fetchRecentPosts(1000),
      fetchRecentProfiles(1000),
    ]);
  } catch {
    // fall through to the static-only sitemap
  }

  const urls = new Set<string>([
    `${SITE_URL}/`,
    `${SITE_URL}/social`,
    `${SITE_URL}/pricing`,
    `${SITE_URL}/billing`,
    `${SITE_URL}/usage`,
  ]);
  for (const post of posts) urls.add(`${SITE_URL}/social/post/${post.id}`);
  for (const profile of profiles) {
    if (profile.username) urls.add(`${SITE_URL}/social/u/${encodeURIComponent(profile.username)}`);
  }

  const entries = [...urls].map(
    (url) => `  <url><loc>${esc(url)}</loc><lastmod>${lastModified}</lastmod></url>`,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600",
    },
  });
}