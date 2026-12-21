import Link from "next/link";

export const metadata = {
  title: "Checkout canceled — Teklrn",
};

export default function BillingCanceledPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-2xl font-bold text-white">Checkout canceled</h1>
      <p className="mt-2 text-gray-400">
        No charge was made. You can try again whenever you&apos;re ready.
      </p>
      <Link
        href="/billing?plan=pro"
        className="mt-6 inline-block rounded-full bg-brand-blue px-5 py-2.5 font-medium text-white hover:bg-brand-blueDark"
      >
        Return to billing
      </Link>
    </main>
  );
}