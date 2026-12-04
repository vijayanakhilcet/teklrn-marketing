"use client";

const products = [
  {
    name: "VS Code Extension",
    desc:
      "Install Teklrn AI directly in VS Code. Sidebar chat, Agent Manager, inline autocomplete, and more.",
    badge: "VS Code Marketplace",
    link: "https://marketplace.visualstudio.com/items?itemName=kilocode.Teklrn-Code",
    icon: "💻",
  },
  {
    name: "JetBrains Plugin",
    desc:
      "Native Split-mode plugin for IntelliJ, PyCharm, WebStorm, and all JetBrains IDEs — no embedded browser.",
    badge: "JetBrains Marketplace",
    link: "https://plugins.jetbrains.com/plugin/28350-kilo-code",
    icon: "⌨️",
  },
  {
    name: "CLI",
    desc:
      "Headless AI coding agent for the terminal. `teklrn` in any project directory to start, plus `kilo run --auto` for CI/CD.",
    badge: "npm · Homebrew · AUR",
    link: "https://teklrn.ai/cli",
    icon: "🖥️",
  },
  {
    name: "Cloud Agent",
    desc: "Run Teklrn from the web — no local machine needed.",
    badge: "app.kilo.ai",
    link: "https://app.kilo.ai/cloud",
    icon: "☁️",
  },
];

export default function Products() {
  return (
    <section id="products" className="pt-24 pb-32">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Meet Teklrn everywhere you work
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            VS Code, JetBrains, CLI, or the cloud — pick your environment.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((p) => (
            <a
              key={p.name}
              href={p.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group block p-6 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center mb-4 text-2xl group-hover:scale-110 transition-transform">
                {p.icon}
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{p.name}</h3>
              <p className="text-gray-400 text-sm leading-relaxed mb-4">
                {p.desc}
              </p>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-brand-blue/20 bg-brand-blue/5 text-brand-blue text-[10px] font-bold uppercase tracking-wider">
                {p.badge}
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
