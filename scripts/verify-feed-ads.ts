#!/usr/bin/env tsx
/**
 * Verify the sponsored-post data path and feed accessibility.
 *
 * Note: ad insertion is client-side (SponsorSlot). This test verifies the
 * public active-sponsorship endpoint and that the feed route renders.
 *
 * Run the dev server first (npm run dev), then:
 *   BASE_URL=http://localhost:3000 npm run verify:ads
 * To test with real data, insert a sponsorship with status='active' first.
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
  const feedRes = await fetch(`${BASE}/api/social/feed`);
  const feed = await feedRes.json().catch(() => null);
  check("feed endpoint responds 200", feedRes.ok, String(feedRes.status));
  check("feed returns posts array", Array.isArray(feed?.posts));

  const spRes = await fetch(`${BASE}/api/social/sponsorships`);
  const sp = await spRes.json().catch(() => null);
  check("sponsorships endpoint responds 200", spRes.ok, String(spRes.status));
  check("sponsorships returns array", Array.isArray(sp?.sponsorships));

  const now = Date.now();
  const valid = (sp?.sponsorships ?? []).every((s: any) => {
    const start = new Date(s.start_at ?? 0).getTime();
    const end = s.end_at ? new Date(s.end_at).getTime() : Infinity;
    return (
      s.status === "active" &&
      start <= now &&
      end > now &&
      typeof s.sponsor_url === "string" &&
      typeof s.body === "string"
    );
  });
  check("active sponsorships respect window/schema", valid);

  const pageRes = await fetch(`${BASE}/social`);
  check("/social renders", pageRes.ok, String(pageRes.status));
}

main()
  .then(() => {
    if (failures > 0) {
      console.error(`\n${failures} check(s) failed`);
      process.exit(1);
    }
    console.log("\nFeed ad checks passed.");
  })
  .catch((err) => {
    console.error("Verification error (is the dev server running?):", err);
    process.exit(1);
  });

export {};