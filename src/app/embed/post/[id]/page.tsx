import Link from "next/link";
import { fetchCommentsById, fetchPostById } from "@/lib/social-public";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Teklrn Social embed",
  robots: { index: false, follow: true },
};

export default async function EmbedPostPage({
  params,
}: {
  params: { id: string };
}) {
  const post = await fetchPostById(params.id);
  if (!post) {
    return (
      <div style={{ padding: 24, fontFamily: "system-ui, sans-serif", color: "#fff" }}>
        Post not found.
      </div>
    );
  }

  const comments = await fetchCommentsById(post.id);
  const locked = Boolean(post.is_paid);
  const body = locked ? post.body.slice(0, 300) : post.body;
  const handle = post.author_username?.replace(/^@/, "");

  return (
    <div style={{ fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", background: "#0b0b0d", color: "#eee", padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <span style={{ width: 34, height: 34, borderRadius: 17, background: "linear-gradient(135deg,#3b82f6,#9b72f2)", display: "grid", placeItems: "center", fontWeight: 700, color: "#fff" }}>
          T
        </span>
        <div style={{ fontSize: 14, fontWeight: 600 }}>
          {post.author_name ?? "Anonymous"}
          {handle && <span style={{ color: "#888", fontWeight: 400 }}> @{handle}</span>}
        </div>
        <span style={{ marginLeft: "auto", fontSize: 11, color: "#777" }}>{post.topic}</span>
      </div>

      {post.img_url && (
        <img src={post.img_url} alt="" style={{ width: "100%", borderRadius: 12, marginBottom: 12 }} />
      )}
      {post.video_url && (
        <video src={post.video_url} controls style={{ width: "100%", borderRadius: 12, marginBottom: 12 }} />
      )}

      <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5, fontSize: 15, margin: 0 }}>
        {body}
        {locked && <span style={{ color: "#fbbf24" }}>\n\n[Paid post — view full thread on Teklrn Social]</span>}
      </p>

      <div style={{ marginTop: 14, fontSize: 13, color: "#aaa" }}>
        {post.like_count ?? 0} likes · {post.repost_count ?? 0} reposts · {comments.length} comments
      </div>

      <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #222", fontSize: 12, color: "#888" }}>
        <Link href={`/social/post/${post.id}`} style={{ color: "#60a5fa", textDecoration: "none" }}>
          View the full thread on Teklrn Social →
        </Link>
      </div>
    </div>
  );
}