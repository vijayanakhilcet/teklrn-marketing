import type { Metadata } from "next";
import PromotePostModal from "@/components/social/PromotePostModal";

export const metadata: Metadata = {
  title: "Promote a post — Teklrn Social",
  description: "Sponsor a labeled card in the Teklrn Social feed.",
};

export default function PromotePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-3xl font-bold text-white">Sponsor Teklrn Social</h1>
      <p className="mt-2 text-gray-400">
        Reach the community with a clearly labeled Sponsored card. Free users see promotions; Pro users
        get an ad-free feed.
      </p>
      <div className="mt-8">
        <PromotePostModal />
      </div>
    </main>
  );
}