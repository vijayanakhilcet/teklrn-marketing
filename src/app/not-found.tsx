import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-brand-blue font-mono text-sm font-bold tracking-widest mb-3">404</p>
      <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">This page scrolled away</h1>
      <p className="text-gray-400 max-w-md mb-8 leading-relaxed">
        The page you asked for is not here — but the live feed never stops. Jump back in.
      </p>
      <div className="flex flex-col sm:flex-row gap-4">
        <Link
          href="/social"
          className="px-8 py-3.5 rounded-full bg-brand-blue text-white font-semibold hover:bg-brand-blueDark transition-colors"
        >
          Open Teklrn Social →
        </Link>
        <Link
          href="/"
          className="px-8 py-3.5 rounded-full border border-white/20 bg-white/5 text-white font-semibold hover:bg-white/10 transition-colors"
        >
          Back to Teklrn AI
        </Link>
      </div>
    </div>
  );
}
