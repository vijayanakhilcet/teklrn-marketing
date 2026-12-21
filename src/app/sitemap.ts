import type { MetadataRoute } from "next";
import { fetchRecentPosts, fetchRecentProfiles } from "@/lib/social-public";

export const dynamic = "force-dynamic";

const BASE = "https://teklrn.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/social`, lastModified, changeFrequency: "hourly", priority: 0.9 },
    { url: `${BASE}/pricing`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/billing`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/usage`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/tos`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/dmca`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const [posts, profiles] = await Promise.all([
      fetchRecentPosts(1000),
      fetchRecentProfiles(1000),
    ]);

    const postRoutes: MetadataRoute.Sitemap = posts.map((post) => ({
      url: `${BASE}/social/post/${post.id}`,
      lastModified: new Date(post.created_at),
      changeFrequency: "daily",
      priority: 0.6,
    }));

    const profileRoutes: MetadataRoute.Sitemap = profiles
      .filter((profile) => profile.username)
      .map((profile) => ({
        url: `${BASE}/social/u/${encodeURIComponent(profile.username!)}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.4,
      }));

    return [...staticRoutes, ...postRoutes, ...profileRoutes];
  } catch (err) {
    console.error("sitemap fetch failed:", err);
    return staticRoutes;
  }
}