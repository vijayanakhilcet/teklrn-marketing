import type { MetadataRoute } from "next";

// Installable iPhone/Android web app: "Teklrn Social" installs to the home
// screen from Safari (Share → Add to Home Screen) and launches full-screen
// at /social like a native app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Teklrn Social",
    short_name: "Teklrn",
    description: "Teklrn Social — live news posts, images and videos.",
    id: "/social",
    start_url: "/social",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0b0d",
    theme_color: "#0b0b0d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
