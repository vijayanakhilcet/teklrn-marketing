import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ChatBox from "@/components/ChatBox";
import "./globals.css";

export const metadata: Metadata = {
  title: "Teklrn AI — AI Coding Agent",
  description:
    "The coding agent for building with AI in VS Code, JetBrains, or the CLI. 500+ models, open pricing, zero markup.",
  openGraph: {
    title: "Teklrn AI — AI Coding Agent",
    description:
      "The coding agent for building with AI in VS Code, JetBrains, or the CLI.",
    url: "https://teklrn.ai",
    siteName: "Teklrn AI",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-brand-black text-white">
        <Navbar />
        <main>{children}</main>
        <Footer />
        <ChatBox />
      </body>
    </html>
  );
}
