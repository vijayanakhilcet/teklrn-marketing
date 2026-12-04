"use client";

export default function Pricing() {
  return (
    <section id="pricing" className="pt-24 pb-32 bg-black">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Open pricing. Zero markup.
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            You pick from 500+ models and pay the model provider&rsquo;s rate.
            Teklrn adds nothing on top.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {/* Free tier */}
          <div className="p-8 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-lg font-semibold text-white mb-2">Free to start</h3>
            <p className="text-gray-400 text-sm mb-6">
              No API keys required to begin exploring.
            </p>
            <ul className="space-y-3 text-sm text-gray-400 mb-8">
              <li>Community models</li>
              <li>VS Code, JetBrains, CLI access</li>
              <li>Open source agents &amp; skills</li>
            </ul>
            <a
              href="https://teklrn.ai/cli/install"
              className="w-full py-3 rounded-lg border border-white/20 text-white text-sm font-medium hover:bg-white/5 transition-colors"
            >
              Get Started
            </a>
          </div>

          {/* Pay-as-you-go */}
          <div className="p-8 rounded-xl border border-brand-blue/30 bg-brand-blue/5 relative">
            <span className="absolute -top-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-brand-blue text-black text-xs font-bold uppercase tracking-wider">
              Most popular
            </span>
            <h3 className="text-lg font-semibold text-white mb-2">Pay-as-you-go</h3>
            <div className="text-2xl font-bold text-white mb-1">
              ${0}
            </div>
            <p className="text-gray-400 text-xs mb-6">+ model provider&rsquo;s rate</p>
            <ul className="space-y-3 text-sm text-gray-400 mb-8">
              <li>500+ models, switch mid-task</li>
              <li>Terminal &amp; browser control</li>
              <li>Self-checking &amp; code reviews</li>
              <li>Teklrn Marketplace access</li>
              <li>Autonomous mode for CI/CD</li>
            </ul>
            <a
              href="https://app.kilo.ai/cloud"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-lg bg-brand-blue text-black text-center text-sm font-semibold hover:bg-brand-blueDark transition-colors"
            >
              Start Billing
            </a>
          </div>

          {/* Enterprise */}
          <div className="p-8 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-lg font-semibold text-white mb-2">Enterprise</h3>
            <p className="text-gray-400 text-sm mb-6">
              Self-hosted, SOC 2, and priority support.
            </p>
            <ul className="space-y-3 text-sm text-gray-400 mb-8">
              <li>Self-hosted deployment</li>
              <li>Org-level model pinning &amp; controls</li>
              <li>Dedicated support</li>
            </ul>
            <a
              href="mailto:sales@teklrn.ai"
              className="w-full py-3 rounded-lg border border-white/20 text-white text-sm font-medium hover:bg-white/5 transition-colors"
            >
              Contact Sales
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
