"use client";

const features = [
  {
    title: "Code generation",
    description:
      "Write and edit code across multiple files from natural language prompts.",
  },
  {
    title: "Inline autocomplete",
    description:
      "Ghost-text suggestions you accept with tab, right in your editor.",
  },
  {
    title: "Self-checking",
    description: "The agent reviews and corrects its own work before you see it.",
  },
  {
    title: "Terminal & browser control",
    description: "Run commands and automate the web from inside the agent.",
  },
  {
    title: "Teklrn Marketplace",
    description:
      "Install agents, skills, MCP servers, and plugins that extend what the agent can do.",
  },
  {
    title: "500+ models",
    description:
      "Match latency, cost, and reasoning to the job with mid-task model switching.",
  },
];

export default function Features() {
  return (
    <section id="features" className="pt-24 pb-32 bg-black">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Everything an AI coding agent should do
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Built for real software engineering, not just chat.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <div
              key={i}
              className="p-6 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-colors group"
            >
              <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center mb-4 group-hover:bg-brand-blue/20 transition-colors">
                <span className="text-brand-blue font-bold">{i + 1}</span>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{f.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
