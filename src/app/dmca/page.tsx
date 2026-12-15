import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DMCA Takedown Notice — Teklrn Social",
  description:
    "Submit a DMCA copyright takedown notice for content on Teklrn Social at teklrn.com/social.",
};

export default function DmcaPage() {
  return (
    <article className="max-w-3xl mx-auto px-6 sm:px-8 py-12 lg:py-20">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-white mb-4">DMCA Takedown Notice</h1>
        <p className="text-gray-500 text-sm">
          If you believe content on Teklrn Social infringes your copyright, submit a notice below.
        </p>
      </header>

      <section className="space-y-6">
        <h2 className="text-xl font-bold text-white">How to submit a takedown notice</h2>
        <p className="text-gray-400 leading-relaxed">
          Email <a href="mailto:privacy@teklrn.com" className="text-brand-blue hover:underline">privacy@teklrn.com</a>
          with the subject &quot;DMCA Takedown Notice&quot;. Include all of the following:
        </p>
        <ul className="list-disc list-inside text-gray-400 leading-relaxed space-y-2">
          <li>Identification of the copyrighted work you claim has been infringed.</li>
          <li>Identification of the material you claim is infringing, including the exact URL of the post on teklrn.com/social.</li>
          <li>Your contact information (email address, physical address, and phone number).</li>
          <li>A statement that you have a good-faith belief that use of the material is not authorized by the copyright owner, its agent, or the law.</li>
          <li>A statement that the information in your notice is accurate, under penalty of perjury,           that you are the copyright owner or authorized to act on the owner&apos;s behalf.</li>
          <li>Your physical or electronic signature.</li>
        </ul>

        <h2 className="text-xl font-bold text-white">What happens next</h2>
        <p className="text-gray-400 leading-relaxed">
          Upon receipt of a valid notice we will remove or disable access to the allegedly infringing material and
          notify the user who posted it. Repeat infringers may have their accounts terminated. We do not adjudicate
          disputes; if you and the poster disagree, the matter should be resolved between you or in court.
        </p>

        <h2 className="text-xl font-bold text-white">Counter-notice</h2>
        <p className="text-gray-400 leading-relaxed">
          If your content was removed in error, you may submit a counter-notice to the same email identifying the
          removed material, your contact information, a statement under penalty of perjury that you believe the removal
          was a mistake, and consent to jurisdiction. We will forward valid counter-notices to the claimant.
        </p>
      </section>
    </article>
  );
}
