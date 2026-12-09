import Avatar from "@/components/social/Avatar";
import type { Sponsor } from "@/app/social/data";

export default function SponsoredPost({ sponsor }: { sponsor: Sponsor }) {
  const persona = { name: sponsor.name, handle: sponsor.handle, from: sponsor.from, to: sponsor.to, verified: true };
  return (
    <article className="flex gap-3 px-4 py-3 border-b border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
      <Avatar persona={persona} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="font-semibold text-white truncate">{sponsor.name}</span>
          <span className="text-gray-500 truncate">@{sponsor.handle}</span>
          <span className="text-gray-600">·</span>
          <span className="text-gray-500 shrink-0">Sponsored</span>
        </div>
        <p className="mt-1 text-[15px] leading-relaxed text-gray-200 break-words">{sponsor.text}</p>
        <img
          src={`https://picsum.photos/seed/${encodeURIComponent(sponsor.img)}/800/400`}
          alt={`${sponsor.name} sponsored creative`}
          className="mt-3 w-full h-auto rounded-2xl border border-white/10 bg-white/5"
          loading="lazy"
        />
        <div className="mt-3">
          <a
            href={sponsor.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-brand-blue text-white text-sm font-semibold px-4 py-1.5 hover:bg-brand-blueDark transition-colors"
          >
            {sponsor.cta}
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-7-7l7 7-7 7" /></svg>
          </a>
        </div>
      </div>
    </article>
  );
}