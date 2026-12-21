import AffiliateLink from "@/components/social/AffiliateLink";

const TOOLS = [
  {
    name: "Vercel",
    description: "Deploy frontend and serverless apps instantly.",
    href: "https://vercel.com",
  },
  {
    name: "Supabase",
    description: "Postgres, auth, storage and realtime APIs in one box.",
    href: "https://supabase.com",
  },
  {
    name: "Cloudflare",
    description: "CDN, edge functions and Durable Objects.",
    href: "https://cloudflare.com",
  },
  {
    name: "OpenAI",
    description: "Models and tools for building with AI.",
    href: "https://openai.com",
  },
  {
    name: "GitHub",
    description: "Where the code and the collaboration live.",
    href: "https://github.com",
  },
  {
    name: "Anthropic",
    description: "Claude models for safe, capable assistants.",
    href: "https://anthropic.com",
  },
];

export default function RecommendedTools() {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <h2 className="font-semibold text-white">Recommended tools</h2>
      <p className="mt-1 text-xs text-gray-500">
        Handpicked dev tools. Affiliate links help fund Teklrn Social.
      </p>
      <ul className="mt-3 space-y-2">
        {TOOLS.map((tool) => (
          <li key={tool.name}>
            <AffiliateLink
              href={tool.href}
              className="text-sm text-gray-200 hover:text-brand-blue"
            >
              {tool.name}
              <span className="text-gray-500"> — {tool.description}</span>
            </AffiliateLink>
          </li>
        ))}
      </ul>
    </section>
  );
}