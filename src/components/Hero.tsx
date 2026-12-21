"use client";

import Link from "next/link";

const SHOT = "/2.2.png";

export default function Hero() {
  return (
    <section className="relative pt-20 pb-24 sm:pt-32 sm:pb-32 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 relative z-10">
        <div className="max-w-5xl lg:flex lg:items-center lg:gap-12">
          <div className="lg:w-1/2">
            <h1 className="text-6xl sm:text-7xl font-bold text-white leading-tight mb-6 tracking-tight">
              The coding agent
              <br />
              <span className="text-brand-blue">for building with AI.</span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-400 mb-8 max-w-lg leading-relaxed">
              Meet Teklrn everywhere you work: VS Code, JetBrains, or the CLI.
              Pick from 500+ models, switch between them mid-task, and pay the
              model provider&rsquo;s rate with zero markup. No API keys required
              to start.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <a
                href="/billing?plan=free"
                className="px-8 py-4 rounded-full bg-brand-blue text-white font-semibold text-base hover:bg-brand-blueDark transition-colors shadow-[0_0_20px_rgba(59,130,246,0.35)]"
              >
                Get Started →
              </a>
              <Link
                href="/social"
                className="px-8 py-4 rounded-full border border-white/20 bg-white/5 text-white font-semibold text-base hover:bg-white/10 hover:border-white/30 transition-colors"
              >
                Teklrn Social
              </Link>
              <Link
                href="/social/messages"
                className="px-8 py-4 rounded-full border border-brand-blue bg-brand-blue/10 text-white font-semibold text-base hover:bg-brand-blue hover:border-brand-blueDark transition-colors shadow-[0_0_20px_rgba(59,130,246,0.2)]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 mr-2"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Chat
              </Link>
              <a
                href="https://teklrn.com/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="px-8 py-4 rounded-full border border-white/20 bg-white/5 text-white font-semibold text-base hover:bg-white/10 hover:border-white/30 transition-colors"
              >
                View Docs
              </a>
            </div>
          </div>
          <div className="lg:w-1/2 mt-12 lg:mt-0">
            <img
              src={SHOT}
              alt="Teklrn AI"
              className="mx-auto block w-72 h-72 lg:w-96 lg:h-96 object-contain rounded-full p-[8%] border border-white/10 shadow-[0_20_40px_-10px_rgba(0,0,0,0.4)]"
            />
          </div>
        </div>
      </div>

      {/* Decorative grid background */}
      <div className="absolute inset-0 -z-10 opacity-10">
        <div className="w-full h-full bg-[linear-gradient(to_right,#1e1e1e_1px,transparent_1px),linear-gradient(to_bottom,#1e1e1e_1px,transparent_1px)] bg-[size:4rem_4rem]"></div>
      </div>
    </section>
  );
}
