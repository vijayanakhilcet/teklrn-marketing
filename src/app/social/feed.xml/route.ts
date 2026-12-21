import { fetchRecentPosts, SITE_URL } from "@/lib/social-public";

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
  const posts = await fetchRecentPosts(100);
  const buildDate = new Date().toUTCString();

  const items = posts.map((post) => {
    const handle = post.author_username?.replace(/^@/, "");
    const title = `${post.author_name ?? "Anonymous"} on Teklrn Social — ${post.topic}`;
    const url = `${SITE_URL}/social/post/${post.id}`;
    const description = (post.body ?? "").replace(/\s+/g, " ").slice(0, 500);
    return `  <item>
    <title>${esc(title)}</title>
    <link>${esc(url)}</link>
    <guid isPermaLink="true">${esc(url)}</guid>
    <description>${esc(description)}</description>
    <pubDate>${new Date(post.created_at).toUTCString()}</pubDate>
    ${handle ? `<author>${esc(handle)}</author>` : ""}
  </item>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Teklrn Social</title>
    <link>${esc(SITE_URL + "/social")}</link>
    <description>Live posts from the Teklrn community</description>
    <language>en</language>
    <lastBuildDate>${buildDate}</lastBuildDate>
    <atom:link href="${esc(SITE_URL + "/social/feed.xml")}" rel="self" type="application/rss+xml" />
${items.join("\n")}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600",
    },
  });
}