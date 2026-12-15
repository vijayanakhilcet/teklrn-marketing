"use client";

import Link from "next/link";

export default function Footer() {
  return (
    <footer className="pt-16 pb-12 border-t border-white/10 bg-black">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
          <div className="flex items-center gap-2">
            <img
              src="/2.2.png"
              alt="Teklrn AI logo"
              width={24}
              height={24}
              className="w-6 h-6 object-contain rounded-full p-[12%]"
            />
            <span className="font-bold text-xl tracking-tight text-white font-mono">
              Teklrn AI
            </span>
          </div>
          <p className="text-gray-500 text-sm hidden md:block">
            The coding agent for building with AI.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12 text-sm">
          <div>
            <h4 className="text-white font-semibold mb-4">Product</h4>
            <ul className="space-y-2 text-gray-400">
              <li>
                <a
                  href="https://teklrn.ai/cli/install"
                  className="hover:text-white transition-colors"
                >
                  CLI
                </a>
              </li>
              <li>
                <a
                  href="https://marketplace.visualstudio.com/items?itemName=kilocode.Teklrn-Code"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  VS Code Extension
                </a>
              </li>
              <li>
                <a
                  href="https://plugins.jetbrains.com/plugin/28350-kilo-code"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  JetBrains Plugin
                </a>
              </li>
              <li>
                <a
                  href="https://app.kilo.ai/cloud"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Cloud Agent
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">Resources</h4>
            <ul className="space-y-2 text-gray-400">
              <li>
                <a
                  href="https://teklrn.com/docs"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Documentation
                </a>
              </li>
              <li>
                <a
                  href="https://blog.kilo.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Blog
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Teklrn-Org/kilocode"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">Community</h4>
            <ul className="space-y-2 text-gray-400">
              <li>
                <Link href="/social" className="hover:text-white transition-colors">
                  Teklrn Social
                </Link>
              </li>
              <li>
                <a
                  href="https://x.com/kilocode"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  X (Twitter)
                </a>
              </li>
              <li>
                <a
                  href="https://teklrn.ai/discord"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Discord
                </a>
              </li>
              <li>
                <a
                  href="https://www.reddit.com/r/kilocode/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Reddit
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
          <p>© {new Date().getFullYear()} Teklrn AI. MIT License.</p>
          <div className="flex gap-6 mt-4 md:mt-0">
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <Link href="/tos" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link href="/dmca" className="hover:text-white transition-colors">
              DMCA
            </Link>
            <a
              href="https://github.com/Teklrn-Org/kilocode"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://x.com/kilocode"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              X
            </a>
            <a
              href="https://teklrn.ai/discord"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Discord
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
