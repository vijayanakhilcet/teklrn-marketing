"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

const plans: Record<string, { name: string; price: string; tokens: string }> = {
  free: { name: "Free", price: "$0/month", tokens: "100K tokens/mo" },
  pro: { name: "Pro", price: "$10/month", tokens: "2M tokens/mo" },
  team: { name: "Team", price: "$19/user/month", tokens: "5M tokens/user/mo" },
  enterprise: { name: "Enterprise", price: "Custom", tokens: "Unlimited tokens" },
  tokens: { name: "Token Pack", price: "Pay-as-you-go", tokens: "Additional tokens" },
};

import { Suspense } from "react";

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-brand-black pt-24 pb-32 flex items-center justify-center"><p className="text-gray-400">Loading...</p></div>}>
      <BillingContent />
    </Suspense>
  );
}

function BillingContent() {
  const searchParams = useSearchParams();
  const planKey = searchParams.get("plan") || "pro";
  const plan = plans[planKey] || plans.pro;
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setProcessing(true);
    // Simulate checkout
    setTimeout(() => {
      setProcessing(false);
      setSuccess(true);
    }, 2000);
  }

  if (success) {
    return (
      <div className="min-h-screen bg-brand-black pt-24 pb-32 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Subscription Activated!</h1>
          <p className="text-gray-400 mb-6">You&apos;re now on the {plan.name} plan with {plan.tokens}.</p>
          <a href="/usage" className="px-6 py-3 rounded-lg bg-brand-blue text-white font-medium hover:bg-brand-blueDark transition-colors">
            View Usage Dashboard
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-black pt-24 pb-32">
      <div className="max-w-2xl mx-auto px-6 sm:px-8">
        <h1 className="text-3xl font-bold text-white mb-8">Checkout</h1>

        {/* Order Summary */}
        <div className="p-6 rounded-xl border border-white/10 bg-white/5 mb-8">
          <h2 className="text-white font-semibold mb-4">Order Summary</h2>
          <div className="flex justify-between text-gray-300 mb-2">
            <span>Teklrn AI {plan.name} Plan</span>
            <span className="text-white font-medium">{plan.price}</span>
          </div>
          <div className="flex justify-between text-gray-400 text-sm mb-4">
            <span>Token allowance</span>
            <span>{plan.tokens}</span>
          </div>
          <div className="border-t border-white/10 pt-4 flex justify-between">
            <span className="text-white font-bold">Total</span>
            <span className="text-white font-bold">{plan.price}</span>
          </div>
        </div>

        {/* Payment Form */}
        <form onSubmit={handleCheckout} className="space-y-6">
          <div>
            <label className="block text-gray-300 text-sm mb-2">Card Number</label>
            <input
              type="text"
              placeholder="4242 4242 4242 4242"
              className="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/30"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-300 text-sm mb-2">Expiry</label>
              <input
                type="text"
                placeholder="MM/YY"
                className="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/30"
                required
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm mb-2">CVC</label>
              <input
                type="text"
                placeholder="123"
                className="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/30"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-gray-300 text-sm mb-2">Email</label>
            <input
              type="email"
              placeholder="you@example.com"
              className="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-gray-500 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/30"
              required
            />
          </div>
          <button
            type="submit"
            disabled={processing}
            className="w-full py-3 rounded-lg bg-brand-blue text-white font-semibold hover:bg-brand-blueDark transition-colors disabled:opacity-50"
          >
            {processing ? "Processing..." : `Subscribe to ${plan.name}`}
          </button>
          <p className="text-gray-500 text-xs text-center">
            14-day free trial. Cancel anytime. Secured by Stripe.
          </p>
        </form>
      </div>
    </div>
  );
}
