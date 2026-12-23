import type { Metadata } from "next";
import SocialFeed from "@/components/social/SocialFeed";
import ReferralCapture from "@/components/social/ReferralCapture";
import ChatBox from "@/components/ChatBox";

export const metadata: Metadata = {
  title: "Teklrn Social — Live from the community",
  description:
    "A live feed refreshing every 10 minutes: tech, AI, space, sports and more — high-res photos and brand-free videos that autoplay as you scroll. Streaks, XP, stories and interviews with tech personalities.",
  alternates: { canonical: "/social" },
  openGraph: {
    type: "website",
    locale: "en_US",
    title: "Teklrn Social — Live from the community",
    description:
      "The internet's posts, refreshed every 10 minutes: high-res photos, autoplay videos (no brand logos), tech-personality interviews, streaks and XP.",
    url: "https://teklrn.com/social",
    siteName: "Teklrn Social",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Teklrn Social — live feed",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Teklrn Social — Live from the community",
    description:
      "Live feed refreshing every 10 minutes with autoplay brand-free videos, high-res photos, streaks and XP.",
    images: ["/opengraph-image"],
  },
};

export default function SocialPage() {
  return (
    <div className="pt-20 sm:pt-24">
      <ReferralCapture />
      <SocialFeed />
      <ChatBox />
    </div>
  );
}
