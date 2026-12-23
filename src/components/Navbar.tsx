"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import MessagesUnreadBadge from "@/components/social/MessagesUnreadBadge";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const lastY = useRef(0);
  const hiddenRef = useRef(false);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const down = y > lastY.current && y > 80;
        const up = y < lastY.current;
        lastY.current = y;
        setScrolled(y > 10);
        let next = hiddenRef.current;
        if (mobileOpen) next = false;
        else if (down) next = true;
        else if (up || y <= 80) next = false;
        if (next !== hiddenRef.current) {
          hiddenRef.current = next;
          setNavHidden(next);
        }
        document.body.classList.toggle("nav-hidden", next);
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileOpen]);

  return (
    <nav
      className={`fixed top-0 w-full z-50 transition-all duration-300 will-change-transform ${
        navHidden ? "-translate-y-full" : "translate-y-0"
      } ${
        scrolled
          ? "bg-black/80 backdrop-blur-md border-b border-white/10"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between h-20 sm:h-24">
          <Link href="/" className="flex items-center gap-2">
            <img
              src="/2.2.png"
              alt="Teklrn AI logo"
              width={64}
              height={64}
              className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 object-contain rounded-full p-1.5"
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
            <Link href="/pricing" className="hover:text-white transition-colors">
              Pricing
            </Link>
            <Link href="/usage" className="hover:text-white transition-colors">
              Usage
            </Link>
            <a
              href="https://teklrn.com/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Docs
            </a>
          </div>

          <div className="flex items-center gap-4">
              <Link
                href="/social"
                className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.66l-5.214-6.817-5.966 6.817H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z" />
                </svg>
                Social
              </Link>
              <Link
                href="/social/messages"
                className="hidden sm:flex items-center gap-2 relative px-4 py-2 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Messages
                <MessagesUnreadBadge />
              </Link>
            <a
              href="https://github.com/Teklrn-Org/kilocode"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors"
            >
              GitHub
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
            <Link
              href="/social"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Teklrn Social
            </Link>
            <Link
              href="/social/messages"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Messages
            </Link>
            <a
              href="https://github.com/Teklrn-Org/kilocode"
              target="_blank"
              rel="noopener noreferrer"
              className="block px-3 py-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}
