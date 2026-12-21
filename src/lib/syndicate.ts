import { absoluteUrl } from "@/lib/social-public";

export type Platform = "x" | "bluesky" | "mastodon" | "discord" | "slack";

export type SyndicateResult = { platform: Platform; ok: boolean; externalId?: string; error?: string };

export type SyndicatablePost = {
  id: string;
  body: string;
  topic: string;
  author_name: string | null;
  author_username: string | null;
  created_at: string;
  like_count: number | null;
  repost_count: number | null;
  comment_count: number | null;
  is_paid: boolean | null;
};

export function enabledPlatforms(): Platform[] {
  const list: Platform[] = [];
  if (process.env.X_BEARER_TOKEN) list.push("x");
  if (process.env.BLUESKY_DID && process.env.BLUESKY_APP_PASSWORD) list.push("bluesky");
  if (process.env.MASTODON_BASE_URL && process.env.MASTODON_ACCESS_TOKEN) list.push("mastodon");
  if (process.env.DISCORD_WEBHOOK_URL) list.push("discord");
  if (process.env.SLACK_WEBHOOK_URL) list.push("slack");
  return list;
}

function textFor(post: SyndicatablePost, max: number): string {
  const body = post.body.replace(/\s+/g, " ").trim().slice(0, Math.max(0, max - 120));
  const handle = post.author_username?.replace(/^@/, "");
  const author = post.author_name ?? handle ?? "Teklrn user";
  const url = absoluteUrl(`/social/post/${post.id}`);
  return `${body}\n\n— ${author}\n${url}`;
}

export async function syndicateToPlatforms(
  post: SyndicatablePost,
  platforms: Platform[],
): Promise<SyndicateResult[]> {
  const results: SyndicateResult[] = [];

  for (const platform of platforms) {
    try {
      let externalId: string | undefined;

      if (platform === "x") {
        const res = await fetch("https://api.x.com/2/tweets", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.X_BEARER_TOKEN!}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text: textFor(post, 270) }),
        });
        if (!res.ok) throw new Error(`x ${res.status}: ${await res.text()}`);
        const data = (await res.json()) as { data?: { id?: string } };
        externalId = data.data?.id;
      } else if (platform === "bluesky") {
        const sessionRes = await fetch("https://bsky.app/api/xrpc/com.atproto.server.createSession", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: process.env.BLUESKY_DID,
            password: process.env.BLUESKY_APP_PASSWORD,
          }),
        });
        if (!sessionRes.ok) throw new Error(`bluesky session ${sessionRes.status}`);
        const session = (await sessionRes.json()) as { accessToken: string; did: string };

        const postRes = await fetch("https://bsky.app/api/xrpc/com.atproto.repo.createRecord", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            repo: session.did,
            collection: "app.bsky.feed.post",
            record: {
              text: textFor(post, 290),
              createdAt: new Date().toISOString(),
            },
          }),
        });
        if (!postRes.ok) throw new Error(`bluesky post ${postRes.status}: ${await postRes.text()}`);
        const data = (await postRes.json()) as { uri?: string };
        externalId = data.uri;
      } else if (platform === "mastodon") {
        const res = await fetch(`${process.env.MASTODON_BASE_URL}/api/v1/status`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.MASTODON_ACCESS_TOKEN!}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: textFor(post, 480) }),
        });
        if (!res.ok) throw new Error(`mastodon ${res.status}: ${await res.text()}`);
        const data = (await res.json()) as { id?: string };
        externalId = data.id;
      } else if (platform === "discord") {
        const res = await fetch(process.env.DISCORD_WEBHOOK_URL!, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: textFor(post, 1900) }),
        });
        if (!res.ok) throw new Error(`discord ${res.status}`);
        externalId = "discord";
      } else if (platform === "slack") {
        const res = await fetch(process.env.SLACK_WEBHOOK_URL!, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: textFor(post, 3000) }),
        });
        if (!res.ok) throw new Error(`slack ${res.status}`);
        externalId = "slack";
      }

      results.push({ platform, ok: true, externalId });
    } catch (err) {
      results.push({
        platform,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return results;
}