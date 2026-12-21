#!/usr/bin/env tsx
/**
 * Verify programmatic distribution endpoints:
 *  - /sitemap.xml includes static + dynamic posts/profiles
 *  - /social/sitemap.xml is valid XML with post/profile entries
 *  - /social/feed.xml is RSS 2.0 with items
 *  - a post page renders JSON-LD + Open Graph tags
 *
 * Run the dev server first: npm run dev
 * Then: BASE_URL=http://localhost:3000 npm run verify:seo
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  const sitemapRes = await fetch(`${BASE}/sitemap.xml`);
  const sitemap = await sitemapRes.text();
  check("/sitemap.xml responds 200", sitemapRes.ok, String(sitemapRes.status));
  check("/sitemap.xml includes posts", /\/social\/post\/[0-9a-f-]{36}/.test(sitemap));
  check("/sitemap.xml includes profiles", /\/social\/u\/[^<"]+/.test(sitemap));

  const socialSitemapRes = await fetch(`${BASE}/social/sitemap.xml`);
  const socialSitemap = await socialSitemapRes.text();
  check("/social/sitemap.xml responds 200", socialSitemapRes.ok, String(socialSitemapRes.status));
  check("/social/sitemap.xml is urlset", socialSitemap.includes("<urlset"));
  check("/social/sitemap.xml includes a post", /\/social\/post\//.test(socialSitemap));

  const feedRes = await fetch(`${BASE}/social/feed.xml`);
  const feed = await feedRes.text();
  check("/social/feed.xml responds 200", feedRes.ok, String(feedRes.status));
  check("/social/feed.xml is RSS", feed.includes("<rss") && feed.includes("<channel"));
  check("/social/feed.xml has items", feed.includes("<item>"));

  const postMatch = socialSitemap.match(/\/social\/post\/[0-9a-f-]{36}/);
  if (postMatch) {
    const postRes = await fetch(`${BASE}${postMatch[0]}`);
    const html = await postRes.text();
    check("post page responds 200", postRes.ok, String(postRes.status));
    check("post page has JSON-LD", html.includes('application/ld+json'));
    check("post page has og:title", html.includes('property="og:title"'));
    check("post page has twitter:card", html.includes("name=\"twitter:card\""));
  } else {
    check("post page fixture found in sitemap", false, "No post URL in sitemap");
  }
}

main()
  .then(() => {
    if (failures > 0) {
      console.error(`\n${failures} check(s) failed`);
      process.exit(1);
    }
    console.log("\nAll SEO/feed checks passed.");
  })
  .catch((err) => {
    console.error("Verification error (is the dev server running?):", err);
    process.exit(1);
  });

export {};