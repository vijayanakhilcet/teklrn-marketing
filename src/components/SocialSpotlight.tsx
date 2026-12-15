import Link from "next/link";

const FEATURES = [
  {
    icon: "⚡",
    title: "Always fresh, never frozen",
    desc: "The feed re-gathers the internet every 10 minutes from hundreds of sources and rotates the newest posts to the top — silently, with no flicker and no waiting.",
  },
  {
    icon: "🎬",
    title: "Videos that just play",
    desc: "Brand-free playback: videos autoplay as you scroll them into view and pause when you scroll away. Only the post's own video, never stock filler — plus interviews with tech personalities.",
  },
  {
    icon: "🔥",
    title: "A streak worth keeping",
    desc: "Daily streaks, XP for reading, watching, liking and sharing, levels, stories, and a Videos-only tab. Works instantly, no account needed.",
  },
  {
    icon: "📲",
    title: "Installs like a real app",
    desc: "Add Teklrn Social to your home screen from the browser — full-screen, fast, and refreshed in the background.",
  },
];

export default function SocialSpotlight() {
  return (
    <section id="social" className="pt-24 pb-32">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="rounded-3xl border border-brand-blue/30 bg-gradient-to-br from-brand-blue/10 via-transparent to-transparent p-8 sm:p-12">
          <div className="text-center mb-12">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-brand-blue/30 bg-brand-blue/10 text-brand-blue text-[11px] font-bold uppercase tracking-wider mb-4">
              New · Teklrn Social
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              The internet, live in one feed
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto leading-relaxed">
              Tech, AI, space, sports, finance and culture — gathered from across the web,
              refreshed every 10 minutes, and rendered instantly in photos and video.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="p-6 rounded-2xl border border-white/10 bg-black/40 hover:bg-white/5 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center mb-4 text-2xl">
                  {f.icon}
                </div>
                <h3 className="text-base font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/social"
              className="px-8 py-4 rounded-full bg-brand-blue text-white font-semibold text-base hover:bg-brand-blueDark transition-colors shadow-[0_0_20px_rgba(59,130,246,0.35)]"
            >
              Open Teklrn Social →
            </Link>
            <p className="text-gray-500 text-sm">
              On iPhone: Share → Add to Home Screen to install the app.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
