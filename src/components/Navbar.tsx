"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 w-full z-50 transition-all duration-300 ${
        scrolled
          ? "bg-black/80 backdrop-blur-md border-b border-white/10"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between h-20 sm:h-24">
          <Link href="/" className="flex items-center gap-2">
            <img
              src="/teklrn.webp"
              alt="Teklrn AI logo"
              width={48}
              height={48}
              className="w-12 h-12 object-contain"
            />
            <span className="font-bold text-xl tracking-tight text-white font-mono">
              Teklrn AI
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-300">
            <Link href="#products" className="hover:text-white transition-colors">
              Products
            </Link>
            <Link href="#features" className="hover:text-white transition-colors">
              Features
            </Link>
            <Link href="#agents" className="hover:text-white transition-colors">
              Agents
            </Link>
            <Link href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </Link>
            <a
              href="https://teklrn.ai/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Docs
            </a>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="https://github.com/Teklrn-Org/kilocode"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://teklrn.ai/cli/install"
              className="px-5 py-2.5 rounded-full bg-brand-blue text-white font-semibold text-sm hover:bg-brand-blueDark transition-colors"
            >
              Get Started
            </a>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 text-white"
              aria-label="Open menu"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16m-7 6h7"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-black border-b border-white/10">
          <div className="px-6 py-4 space-y-3">
            <Link
              href="#products"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Products
            </Link>
            <Link
              href="#features"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Features
            </Link>
            <Link
              href="#agents"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Agents
            </Link>
            <Link
              href="#pricing"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Pricing
            </Link>
            <a
              href="https://github.com/Teklrn-Org/kilocode"
              target="_blank"
              rel="noopener noreferrer"
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://teklrn.ai/cli/install"
              className="block px-4 py-2.5 rounded-full bg-brand-blue text-white text-center font-semibold text-sm hover:bg-brand-blueDark transition-colors"
            >
              Get Started
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}
