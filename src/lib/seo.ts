import type { Metadata } from "next";
import type { PublicPost, PublicProfile } from "@/lib/social-public";
import { absoluteUrl, SITE_URL } from "@/lib/social-public";

export function cleanText(input: string | null | undefined, max = 220): string {
  if (!input) return "";
  const text = input
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${lastSpace > 80 ? cut.slice(0, lastSpace) : cut}...`;
}

export function postAuthorName(post: PublicPost): string {
  return post.author_name?.trim() || post.author_username?.trim() || "Anonymous";
}

export function postAuthorUrl(post: PublicPost): string {
  const handle = post.author_username?.replace(/^@/, "");
  return handle ? `/social/u/${encodeURIComponent(handle)}` : "/social";
}

export function postImageUrl(post: PublicPost): string | null {
  if (!post.img_url) return null;
  if (/^https?:\/\//i.test(post.img_url)) return post.img_url;
  if (post.img_url.startsWith("/")) return absoluteUrl(post.img_url);
  return null;
}

export function postMetadata(post: PublicPost): Metadata {
  const name = postAuthorName(post);
  const handle = post.author_username?.replace(/^@/, "");
  const title = `${name}${handle ? ` @${handle}` : ""} on Teklrn Social`;
  const description = cleanText(post.body, 200) || `A post on Teklrn Social in ${post.topic}.`;
  const url = absoluteUrl(`/social/post/${post.id}`);
  const image = postImageUrl(post);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      siteName: "Teklrn Social",
      locale: "en_US",
      images: image
        ? [{ url: image, width: 1200, height: 630, alt: `${name}'s post on Teklrn Social` }]
        : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export function profileMetadata(profile: PublicProfile): Metadata {
  const handle = profile.username?.replace(/^@/, "");
  const title = `${profile.name}${handle ? ` (@${handle})` : ""} — Teklrn Social`;
  const description = cleanText(
    `${profile.name}${handle ? ` (@${handle})` : ""} on Teklrn Social. Interests: ${
      profile.interests?.length ? profile.interests.join(", ") : "community"
    }.`,
    200,
  );
  const url = absoluteUrl(`/social/u/${encodeURIComponent(profile.username || profile.id)}`);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile",
      title,
      description,
      url,
      siteName: "Teklrn Social",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

function authorJsonLd(post: PublicPost) {
  const name = postAuthorName(post);
  const handle = post.author_username?.replace(/^@/, "");
  return {
    "@type": "Person",
    name,
    ...(handle ? { url: absoluteUrl(`/social/u/${encodeURIComponent(handle)}`) } : {}),
  };
}

export function postJsonLd(post: PublicPost): Record<string, unknown> {
  const url = absoluteUrl(`/social/post/${post.id}`);
  const image = postImageUrl(post);
  const hasComments = (post.comment_count ?? 0) > 0;
  const comments = (post.comment_count ?? 0);
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": hasComments ? "DiscussionForumPosting" : "SocialMediaPosting",
    headline: cleanText(post.body, 180) || `${postAuthorName(post)} on Teklrn Social`,
    description: cleanText(post.body, 400),
    datePublished: post.created_at,
    dateModified: post.created_at,
    author: authorJsonLd(post),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    ...(image ? { image: { "@type": "ImageObject", url: image } } : {}),
    "interactionStatistic": [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: post.like_count ?? 0,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: comments,
      },
    ],
    about: { "@type": "Thing", name: post.topic },
  };
  return ld;
}

export function profileJsonLd(profile: PublicProfile): Record<string, unknown> {
  const handle = profile.username?.replace(/^@/, "");
  const url = absoluteUrl(`/social/u/${encodeURIComponent(profile.username || profile.id)}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        mainEntity: {
          "@type": "Person",
          name: profile.name,
          ...(handle ? { url, sameAs: [url] } : {}),
          ...(profile.interests?.length ? { knowsAbout: profile.interests } : {}),
        },
        numberOfItems: 0,
      },
    ],
  };
}

export function siteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Teklrn Social",
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/social?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}