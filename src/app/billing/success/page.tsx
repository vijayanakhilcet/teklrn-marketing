import { Suspense } from "react";
import { SuccessContent } from "@/components/social/BillingSuccess";

export const metadata = {
  title: "Welcome — Teklrn",
};

export default function BillingSuccessPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <Suspense
        fallback={
          <div className="text-center text-gray-400">Confirming your subscription…</div>
        }
      >
        <SuccessContent />
      </Suspense>
    </main>
  );
}