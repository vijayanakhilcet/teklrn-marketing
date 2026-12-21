export const AFFILIATE_TRACKING_ID =
  process.env.NEXT_PUBLIC_AFFILIATE_ID || "teklrn";

const AFFILIATE_DOMAINS = [
  "vercel.com",
  "supabase.com",
  "cloudflare.com",
  "openai.com",
  "github.com",
  "anthropic.com",
  "azure.microsoft.com",
  "aws.amazon.com",
];

export function isAffiliateLink(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return AFFILIATE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function withTracking(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    url.searchParams.set("aff", AFFILIATE_TRACKING_ID);
    url.searchParams.set("utm_source", "teklrn_social");
    url.searchParams.set("utm_medium", "affiliate");
    return url.toString();
  } catch {
    return rawUrl;
  }
}