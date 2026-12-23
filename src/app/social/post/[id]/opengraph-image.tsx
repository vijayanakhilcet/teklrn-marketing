import { ImageResponse } from "next/og";
import { fetchPostById } from "@/lib/social-public";
import { postAuthorName } from "@/lib/seo";

export const alt = "Teklrn Social post";
export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: { id: string };
}) {
  const post = await fetchPostById(params.id);
  const name = post ? postAuthorName(post) : "Teklrn Social";
  const body = post ? post.body.replace(/\s+/g, " ").slice(0, 220) : "Check out this post on Teklrn Social.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b0b0d",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: "#3b82f6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            T
          </div>
          <div style={{ color: "#fff", fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>
            TEKLRN SOCIAL
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ color: "#9ca3af", fontSize: 26 }}>
            {post?.topic ?? "Tech"} · @{post?.author_username ?? "teklrn"}
          </div>
          <div style={{ color: "#fff", fontSize: 58, fontWeight: 800, lineHeight: 1.15 }}>
            {body}
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, color: "#d1d5db", fontSize: 24 }}>
          <span>{name}</span>
          <span>·</span>
          <span>{post ? `${post.like_count ?? 0} likes` : "teklrn.com/social"}</span>
        </div>
      </div>
    ),
    size,
  );
}