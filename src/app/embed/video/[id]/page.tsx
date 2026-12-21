import Link from "next/link";
import { fetchPostById } from "@/lib/social-public";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Teklrn Social video embed",
  robots: { index: false, follow: true },
};

export default async function EmbedVideoPage({
  params,
}: {
  params: { id: string };
}) {
  const post = await fetchPostById(params.id);
  if (!post?.video_url) {
    return (
      <div style={{ padding: 24, fontFamily: "system-ui, sans-serif", color: "#fff" }}>
        Video not found.
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", background: "#000", color: "#eee" }}>
      <video src={post.video_url} controls autoPlay playsInline style={{ width: "100%", display: "block" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>
          {post.author_name ?? "Anonymous"}
          {post.author_username && (
            <span style={{ color: "#888", fontWeight: 400 }}>
              @{post.author_username.replace(/^@/, "")}
            </span>
          )}
        </div>
        <Link
          href={`/social/post/${post.id}`}
          style={{ marginLeft: "auto", color: "#60a5fa", fontSize: 13, textDecoration: "none" }}
        >
          Watch on Teklrn Social →
        </Link>
      </div>
    </div>
  );
}