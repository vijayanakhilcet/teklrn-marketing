import type { Metadata } from "next";
import SocialFeed from "@/components/social/SocialFeed";

export const metadata: Metadata = {
  title: "Teklrn Social — Live from the community",
  description:
    "A live, Twitter-style feed of the latest Teklrn events, releases, and community builds.",
};

export default function SocialPage() {
  return <SocialFeed />;
}