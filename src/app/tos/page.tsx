import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service — Teklrn Social",
  description:
    "Terms of Service governing your use of Teklrn Social at teklrn.com/social, including user content, conduct, and our content-removal process.",
};

const EFFECTIVE = "December 15, 2026";

export default function TosPage() {
  return (
    <article className="max-w-3xl mx-auto px-6 sm:px-8 py-12 lg:py-20">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-white mb-4">Terms of Service</h1>
        <p className="text-gray-500 text-sm">
          Effective {EFFECTIVE}. These terms govern your use of Teklrn Social (&quot;the Service&quot;), available at teklrn.com/social.
        </p>
      </header>

      <section className="space-y-6">
        <h2 className="text-xl font-bold text-white">1. Acceptance of terms</h2>
        <p className="text-gray-400 leading-relaxed">
          By accessing or using Teklrn Social you agree to these Terms. If you do not agree, do not use the Service.
        </p>

        <h2 className="text-xl font-bold text-white">2. Description of the Service</h2>
        <p className="text-gray-400 leading-relaxed">
          Teklrn Social aggregates publicly available posts, articles, images, and videos from across the internet
          (news sites, official channel feeds, and public forums) and displays them in a single feed. Each post links
          back to its original source; we do not host full articles or videos ourselves except where the original
          publisher provides an embeddable player.
        </p>

        <h2 className="text-xl font-bold text-white">3. User content and conduct</h2>
        <p className="text-gray-400 leading-relaxed">
          You are responsible for any content you post. You may not post content that is illegal, threatening,
          harassing, hateful, sexually explicit, or that infringes anyone else&apos;s rights. We reserve the right to remove
          content and suspend accounts that violate these Terms.
        </p>

        <h2 className="text-xl font-bold text-white">4. Content removal (DMCA)</h2>
        <p className="text-gray-400 leading-relaxed">
          If you believe content on the Service infringes your copyright, submit a takedown notice as described on our
          <a href="/dmca" className="text-brand-blue hover:underline">DMCA page</a>. We will remove or disable access to
          allegedly infringing material upon receipt of a valid notice.
        </p>

        <h2 className="text-xl font-bold text-white">5. Third-party content</h2>
        <p className="text-gray-400 leading-relaxed">
          The Service contains links and embeds to third-party websites. We do not control, endorse, or assume
          responsibility for third-party content. Your use of third-party sites is at your own risk and subject to their
          own terms.
        </p>

        <h2 className="text-xl font-bold text-white">6. Ads and monetization</h2>
        <p className="text-gray-400 leading-relaxed">
          The Service may display advertisements, including Google AdSense ads and labeled sponsored posts. Sponsored
          posts are clearly marked &quot;Sponsored&quot; and link to the advertiser&apos;s site. We are not responsible for advertiser
          content.
        </p>

        <h2 className="text-xl font-bold text-white">7. No warranty; limitation of liability</h2>
        <p className="text-gray-400 leading-relaxed">
          The Service is provided &quot;as is&quot; without warranties of any kind. To the fullest extent permitted by law, Teklrn
          is not liable for any indirect, incidental, or consequential damages arising from your use of the Service.
        </p>

        <h2 className="text-xl font-bold text-white">8. Termination</h2>
        <p className="text-gray-400 leading-relaxed">
          We may suspend or terminate your access to the Service at any time, without notice, for conduct we believe
          violates these Terms.
        </p>

        <h2 className="text-xl font-bold text-white">9. Changes to these terms</h2>
        <p className="text-gray-400 leading-relaxed">
          We may revise these Terms from time to time. Continued use of the Service after changes are posted constitutes
          acceptance of the revised terms.
        </p>

        <h2 className="text-xl font-bold text-white">10. Contact</h2>
        <p className="text-gray-400 leading-relaxed">
          Questions about these Terms: <a href="mailto:privacy@teklrn.com" className="text-brand-blue hover:underline">privacy@teklrn.com</a>.
        </p>
      </section>
    </article>
  );
}
