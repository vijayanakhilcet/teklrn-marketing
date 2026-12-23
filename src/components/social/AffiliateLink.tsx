"use client";

import { isAffiliateLink, withTracking } from "@/lib/affiliate";

export default function AffiliateLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const affiliate = isAffiliateLink(href);
  const finalHref = affiliate ? withTracking(href) : href;

  function track() {
    if (!affiliate) return;
    fetch("/api/social/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "affiliate_click",
        payload: { href: finalHref },
      }),
    }).catch(() => {});
  }

  return (
    <a
      href={finalHref}
      target="_blank"
      rel={affiliate ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"}
      onClick={track}
      className={className}
    >
      {children}
    </a>
  );
}