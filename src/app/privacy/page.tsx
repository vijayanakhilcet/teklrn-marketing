import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Teklrn Social",
  description:
    "How Teklrn Social collects, uses, and protects information when you browse the feed or create an account.",
};

const EFFECTIVE = "December 13, 2026";

const sections: { heading: string; body: string[] }[] = [
  {
    heading: "Information you provide",
    body: [
      "If you create an account, we collect your email address and password (stored hashed by our authentication provider), or the account details returned by Google or GitHub if you sign in with OAuth. Your display name, handle, and avatar come from your profile, which you control.",
      "Posts, comments, likes, reposts, and follows you create in Teklrn Social are stored so the feed can display them and so your interactions persist across visits.",
    ],
  },
  {
    heading: "Information collected automatically",
    body: [
      "When you visit teklrn.com, our hosting provider (Vercel) may log standard request data such as IP address, browser type, and pages visited, for security and performance.",
      "The app caches feed posts and your interest preferences in your browser's local storage so the feed opens instantly and offline. You can clear this at any time by clearing your browser site data.",
    ],
  },
  {
    heading: "Cookies and advertising",
    body: [
      "Teklrn Social displays ads served by Google AdSense. Google and its partners may use cookies to serve ads based on your prior visits to this and other websites. You can opt out of personalized advertising in Google's Ads Settings (adssettings.google.com).",
      "Authentication uses cookies/local storage tokens provided by Supabase to keep you signed in. We do not sell personal information.",
    ],
  },
  {
    heading: "Third-party content",
    body: [
      "Feed posts can contain embedded media from third-party sites such as YouTube and Vimeo, and links to external articles. Those services load their own content when a post is on screen and are governed by their own privacy policies.",
      "Images and videos in the feed are fetched from their original sources (news outlets, Reddit, and other publishers). Loading them reveals your IP address to those hosts, as with any web request.",
    ],
  },
  {
    heading: "How we use information",
    body: [
      "To operate accounts and the social feed, personalize posts based on the interests you select, prevent abuse, and measure basic service health. We do not use your email for marketing unless you opt in separately.",
    ],
  },
  {
    heading: "Data retention and deletion",
    body: [
      "Account data and your posts/comments are kept while your account exists. To delete your account and associated data, contact us at the address below and we will remove it within 30 days. Browser-cached data can be removed immediately by clearing site data.",
    ],
  },
  {
    heading: "Children's privacy",
    body: [
      "Teklrn Social is not directed at children under 13, and we do not knowingly collect personal information from them.",
    ],
  },
  {
    heading: "Changes to this policy",
    body: [
      "We may update this policy from time to time. Material changes will be posted on this page with a new effective date.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-brand-black pt-24 pb-32">
      <div className="max-w-3xl mx-auto px-6 sm:px-8">
        <h1 className="text-4xl sm:text-5xl font-bold text-white mb-3">
          Privacy Policy
        </h1>
        <p className="text-gray-400 mb-2">
          Teklrn Social — the community feed at teklrn.com/social (also available
          as the Teklrn Social iOS app).
        </p>
        <p className="text-gray-500 text-sm mb-12">Effective: {EFFECTIVE}</p>

        <div className="space-y-10">
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className="text-xl font-bold text-white mb-3">{s.heading}</h2>
              {s.body.map((p, i) => (
                <p key={i} className="text-gray-300 leading-relaxed mb-3">
                  {p}
                </p>
              ))}
            </section>
          ))}

          <section>
            <h2 className="text-xl font-bold text-white mb-3">Contact</h2>
            <p className="text-gray-300 leading-relaxed">
              Questions about this policy or requests to delete your data:
              privacy@teklrn.com
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
