import type { Metadata, Viewport } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ChatBox from "@/components/ChatBox";
import PwaRegister from "@/components/PwaRegister";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#0b0b0d",
};

export const metadata: Metadata = {
  title: "Teklrn AI — AI Coding Agent",
  description:
    "The coding agent for building with AI in VS Code, JetBrains, or the CLI. 500+ models, open pricing, zero markup.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Teklrn Social",
    statusBarStyle: "black-translucent",
  },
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
        <PwaRegister />
      </body>
    </html>
  );
}
