import type { MetadataRoute } from "next";

const BASE = "https://teklrn.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/social`, lastModified, changeFrequency: "hourly", priority: 0.9 },
    { url: `${BASE}/pricing`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/billing`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/usage`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/tos`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/dmca`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
}
