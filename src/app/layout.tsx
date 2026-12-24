import type { Metadata, Viewport } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PwaRegister from "@/components/PwaRegister";
import AppInstallPrompt from "@/components/AppInstallPrompt";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#0b0b0d",
  colorScheme: "dark",
};

const SITE_URL = "https://teklrn.com";
const SITE_DESC =
  "The coding agent for building with AI in VS Code, JetBrains, or the CLI. 500+ models, open pricing, zero markup. Plus Teklrn Social: a live feed that refreshes every 10 minutes.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Teklrn AI — AI Coding Agent",
  description: SITE_DESC,
  keywords: [
    "Teklrn", "AI coding agent", "VS Code AI", "JetBrains AI", "AI code assistant",
    "Teklrn Social", "live tech feed", "AI models", "coding agent",
  ],
  authors: [{ name: "Teklrn" }],
  creator: "Teklrn",
  publisher: "Teklrn",
  alternates: { canonical: "/" },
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
    type: "website",
    locale: "en_US",
    title: "Teklrn AI — AI Coding Agent",
    description: SITE_DESC,
    url: SITE_URL,
    siteName: "Teklrn AI",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Teklrn — build with AI, and Teklrn Social live feed",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Teklrn AI — AI Coding Agent",
    description: SITE_DESC,
    images: ["/opengraph-image"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Teklrn",
      url: SITE_URL,
      logo: `${SITE_URL}/icons/icon-512.png`,
    },
    {
      "@type": "WebSite",
      name: "Teklrn",
      url: SITE_URL,
      publisher: { "@type": "Organization", name: "Teklrn" },
    },
    {
      "@type": "SoftwareApplication",
      name: "Teklrn AI",
      url: SITE_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Windows, macOS, Linux",
      description:
        "AI coding agent for VS Code, JetBrains, and the CLI with 500+ models at provider rates, zero markup.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-brand-black text-white">
        <link rel="preconnect" href="https://www.google.com" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="preconnect" href="https://img.youtube.com" />
        <link rel="preconnect" href="https://www.youtube-nocookie.com" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Navbar />
        <main>{children}</main>
        <Footer />
        <PwaRegister />
        <AppInstallPrompt />
      </body>
    </html>
  );
}
