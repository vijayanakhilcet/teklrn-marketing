"use client";

const agents = [
  {
    name: "Code",
    desc: "The default. Implements and edits code from natural language.",
  },
  {
    name: "Plan",
    desc: "Designs architecture and writes implementation plans before any code gets written.",
  },
  {
    name: "Ask",
    desc: "Answers questions about your codebase without touching any files.",
  },
  {
    name: "Debug",
    desc: "Troubleshoots and traces issues.",
  },
];

export default function Agents() {
  return (
    <section id="agents" className="pt-24 pb-32">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Specialized agents for every task
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Switch between agents depending on the job — or build your own
            custom agents.
          </p>
        </div>

        <div className="grid md:grid-cols-4 gap-6">
          {agents.map((a, i) => (
            <div
              key={a.name}
              className="p-6 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center mb-4 font-mono text-brand-blue">
                {i + 1}
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{a.name}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{a.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
