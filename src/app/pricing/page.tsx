"use client";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Get started with AI coding assistance at no cost.",
    tokens: "100K tokens/mo",
    features: [
      "Access to free models",
      "VS Code, JetBrains, CLI",
      "Inline autocomplete",
      "Community support",
      "No credit card required",
    ],
    cta: "Get Started",
    ctaLink: "/billing?plan=free",
    highlight: false,
  },
  {
    name: "Pro",
    price: "$10",
    period: "/month",
    description: "Unlimited coding assistance with premium models.",
    tokens: "2M tokens/mo",
    features: [
      "Everything in Free",
      "500+ premium models",
      "Mid-task model switching",
      "Terminal & browser control",
      "Self-checking & code reviews",
      "Priority support",
      "Usage dashboard",
    ],
    cta: "Subscribe",
    ctaLink: "/billing?plan=pro",
    highlight: true,
  },
  {
    name: "Team",
    price: "$19",
    period: "/user/month",
    description: "Collaborate with your team on AI-powered development.",
    tokens: "5M tokens/user/mo",
    features: [
      "Everything in Pro",
      "Team management",
      "Shared usage pool",
      "Org-level model pinning",
      "Admin controls",
      "SSO & SAML",
      "Dedicated support",
    ],
    cta: "Subscribe",
    ctaLink: "/billing?plan=team",
    highlight: false,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "Self-hosted, SOC 2 compliant, with dedicated support.",
    tokens: "Unlimited tokens",
    features: [
      "Everything in Team",
      "Self-hosted deployment",
      "SOC 2 Type II",
      "Custom model fine-tuning",
      "SLA guarantee",
      "Dedicated account manager",
      "On-premise option",
    ],
    cta: "Contact Sales",
    ctaLink: "/billing?plan=enterprise",
    highlight: false,
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-brand-black pt-24 pb-32">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-4">
            Simple, transparent pricing
          </h1>
          <p className="text-gray-400 max-w-2xl mx-auto text-lg">
            Choose the plan that fits your needs. Pay for what you use. Cancel anytime.
          </p>
        </div>

        {/* Plans Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative p-8 rounded-2xl border flex flex-col ${
                plan.highlight
                  ? "border-brand-blue bg-brand-blue/5 shadow-[0_0_30px_rgba(59,130,246,0.15)]"
                  : "border-white/10 bg-white/5"
              }`}
            >
              {plan.highlight && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-brand-blue text-white text-xs font-bold uppercase tracking-wider">
                  Most Popular
                </span>
              )}
              <h3 className="text-xl font-bold text-white mb-2">{plan.name}</h3>
              <div className="mb-4">
                <span className="text-4xl font-bold text-white">{plan.price}</span>
                <span className="text-gray-400 text-sm ml-1">{plan.period}</span>
              </div>
              <p className="text-gray-400 text-sm mb-4">{plan.description}</p>
              <div className="mb-6 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                <span className="text-brand-blue font-semibold text-sm">{plan.tokens}</span>
              </div>
              <ul className="space-y-3 text-sm text-gray-300 mb-8 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-brand-blue mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <a
                href={plan.ctaLink}
                className={`w-full py-3 rounded-lg text-center font-semibold text-sm transition-colors block ${
                  plan.highlight
                    ? "bg-brand-blue text-white hover:bg-brand-blueDark"
                    : "border border-white/20 text-white hover:bg-white/5"
                }`}
              >
                {plan.cta}
              </a>
            </div>
          ))}
        </div>

        {/* Token Pricing */}
        <div className="max-w-3xl mx-auto text-center mb-16">
          <h2 className="text-2xl font-bold text-white mb-4">Pay-as-you-go tokens</h2>
          <p className="text-gray-400 mb-6">
            Need more? Purchase additional tokens at any time. No subscription required.
          </p>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { amount: "1M tokens", price: "$5" },
              { amount: "5M tokens", price: "$20" },
              { amount: "20M tokens", price: "$60" },
            ].map((t) => (
              <div key={t.amount} className="p-4 rounded-xl border border-white/10 bg-white/5">
                <div className="text-white font-bold text-lg">{t.amount}</div>
                <div className="text-brand-blue font-semibold">{t.price}</div>
                <a
                  href={`/billing?plan=tokens&amount=${t.amount}`}
                  className="mt-3 block w-full py-2 rounded-lg bg-brand-blue text-white text-sm font-medium hover:bg-brand-blueDark transition-colors text-center"
                >
                  Buy
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-white mb-6 text-center">Frequently asked questions</h2>
          <div className="space-y-4">
            {[
              {
                q: "What counts as a token?",
                a: "Tokens are the units used by AI models to process text. Both input (your prompts) and output (AI responses) count as tokens. A typical code file of 100 lines is roughly 2,000-3,000 tokens.",
              },
              {
                q: "Can I upgrade or downgrade my plan?",
                a: "Yes, you can change your plan at any time. Changes take effect at the start of your next billing cycle. Unused tokens do not roll over.",
              },
              {
                q: "What happens when I run out of tokens?",
                a: "You'll receive a notification when you reach 80% usage. Once you hit 100%, you can purchase additional tokens or upgrade your plan. Your service won't be interrupted for in-progress requests.",
              },
              {
                q: "Do unused tokens roll over?",
                a: "No, tokens reset at the start of each billing period. We recommend choosing a plan that matches your typical monthly usage.",
              },
              {
                q: "Is there a free trial for paid plans?",
                a: "Yes! All paid plans include a 14-day free trial. No credit card required to start.",
              },
            ].map((faq) => (
              <div key={faq.q} className="p-4 rounded-xl border border-white/10 bg-white/5">
                <h3 className="text-white font-semibold mb-2">{faq.q}</h3>
                <p className="text-gray-400 text-sm">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
