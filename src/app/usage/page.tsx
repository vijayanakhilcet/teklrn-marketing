"use client";

import { useState } from "react";

const usageData = {
  plan: "Pro",
  totalTokens: 2000000,
  usedTokens: 1245000,
  remainingTokens: 755000,
  billingPeriod: "Dec 1 - Dec 31, 2026",
  nextBilling: "January 1, 2027",
  dailyUsage: [
    { date: "Dec 1", tokens: 45000 },
    { date: "Dec 2", tokens: 62000 },
    { date: "Dec 3", tokens: 38000 },
    { date: "Dec 4", tokens: 71000 },
    { date: "Dec 5", tokens: 55000 },
  ],
};

export default function UsagePage() {
  const [showPurchase, setShowPurchase] = useState(false);
  const pct = Math.round((usageData.usedTokens / usageData.totalTokens) * 100);

  return (
    <div className="min-h-screen bg-brand-black pt-24 pb-32">
      <div className="max-w-5xl mx-auto px-6 sm:px-8 lg:px-12">
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-8">Usage Dashboard</h1>

        {/* Plan Info */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <div className="p-6 rounded-xl border border-white/10 bg-white/5">
            <div className="text-gray-400 text-sm mb-1">Current Plan</div>
            <div className="text-white font-bold text-2xl">{usageData.plan}</div>
            <div className="text-gray-500 text-xs mt-1">{usageData.billingPeriod}</div>
          </div>
          <div className="p-6 rounded-xl border border-white/10 bg-white/5">
            <div className="text-gray-400 text-sm mb-1">Tokens Used</div>
            <div className="text-white font-bold text-2xl">{usageData.usedTokens.toLocaleString()}</div>
            <div className="text-gray-500 text-xs mt-1">of {usageData.totalTokens.toLocaleString()}</div>
          </div>
          <div className="p-6 rounded-xl border border-white/10 bg-white/5">
            <div className="text-gray-400 text-sm mb-1">Next Billing</div>
            <div className="text-white font-bold text-2xl">{usageData.nextBilling}</div>
            <div className="text-gray-500 text-xs mt-1">Auto-renew enabled</div>
          </div>
        </div>

        {/* Usage Bar */}
        <div className="p-6 rounded-xl border border-white/10 bg-white/5 mb-8">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-300">Monthly Token Usage</span>
            <span className="text-brand-blue font-semibold">{pct}%</span>
          </div>
          <div className="w-full h-4 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-blue rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-2">
            <span>{usageData.usedTokens.toLocaleString()} used</span>
            <span>{usageData.remainingTokens.toLocaleString()} remaining</span>
          </div>
        </div>

        {/* Daily Usage Chart */}
        <div className="p-6 rounded-xl border border-white/10 bg-white/5 mb-8">
          <h3 className="text-white font-semibold mb-4">Daily Usage</h3>
          <div className="flex items-end gap-2 h-40">
            {usageData.dailyUsage.map((d) => {
              const maxTokens = Math.max(...usageData.dailyUsage.map((x) => x.tokens));
              const height = (d.tokens / maxTokens) * 100;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full bg-brand-blue/80 rounded-t-sm transition-all hover:bg-brand-blue"
                    style={{ height: `${height}%` }}
                  />
                  <span className="text-gray-500 text-xs">{d.date}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Purchase Tokens */}
        <div className="p-6 rounded-xl border border-white/10 bg-white/5 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-semibold">Purchase Additional Tokens</h3>
            <button
              onClick={() => setShowPurchase(!showPurchase)}
              className="px-4 py-2 rounded-lg bg-brand-blue text-white text-sm font-medium hover:bg-brand-blueDark transition-colors"
            >
              Buy Tokens
            </button>
          </div>
          {showPurchase && (
            <div className="grid sm:grid-cols-3 gap-4 mt-4">
              {[
                { amount: "1M tokens", price: "$5", id: "1m" },
                { amount: "5M tokens", price: "$20", id: "5m" },
                { amount: "20M tokens", price: "$60", id: "20m" },
              ].map((t) => (
                <div key={t.id} className="p-4 rounded-xl border border-white/10 bg-white/5 text-center">
                  <div className="text-white font-bold text-lg">{t.amount}</div>
                  <div className="text-brand-blue font-semibold text-xl mb-3">{t.price}</div>
                  <button
                    onClick={() => alert(`Purchasing ${t.amount} for ${t.price}. Payment integration coming soon.`)}
                    className="w-full py-2 rounded-lg bg-brand-blue text-white text-sm font-medium hover:bg-brand-blueDark transition-colors"
                  >
                    Purchase
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Plan Management */}
        <div className="p-6 rounded-xl border border-white/10 bg-white/5">
          <h3 className="text-white font-semibold mb-4">Plan Management</h3>
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={() => window.location.href = "/pricing"}
              className="px-4 py-2 rounded-lg border border-white/20 text-white text-sm font-medium hover:bg-white/5 transition-colors"
            >
              Upgrade Plan
            </button>
            <button
              onClick={() => alert("Billing cycle changed to annual. You'll save 20%.")}
              className="px-4 py-2 rounded-lg border border-white/20 text-white text-sm font-medium hover:bg-white/5 transition-colors"
            >
              Change Billing Cycle
            </button>
            <button
              onClick={() => { if (confirm("Are you sure you want to cancel?")) alert("Subscription cancelled. You'll have access until the end of your billing period."); }}
              className="px-4 py-2 rounded-lg border border-red-500/30 text-red-400 text-sm font-medium hover:bg-red-500/10 transition-colors"
            >
              Cancel Subscription
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
