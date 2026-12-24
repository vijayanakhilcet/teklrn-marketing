import { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { PostRedirect } from "./PostRedirect";

function esc(s?: string | null) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  let title = "Shared Post · Teklrn Social";
  let author = "Creator";
  let topic = "#tech";
  let body = "";
  if (supabase) {
    const { data } = await supabase.from("posts").select("*, profiles:author(name, username, interests)").eq("id", params.id).single();
    if (data) {
      const p = data as { body?: string; topic?: string; author_name?: string; profiles?: { name?: string; username?: string; interests?: unknown } | null };
      title = esc(p.body?.slice(0, 60)) || "Shared Post · Teklrn Social";
      author = esc(p.profiles?.name ?? p.author_name ?? "Creator");
      topic = esc(p.topic ?? "#tech");
      body = esc(p.body ?? "");
    }
  }
  const ogUrl = `/api/og?title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}&topic=${encodeURIComponent(topic)}&body=${encodeURIComponent(body)}`;
  return {
    title: `${title} · Teklrn Social`,
    description: body || "A post on Teklrn Social",
    openGraph: {
      title: title,
      description: body || "A post on Teklrn Social",
      type: "website",
      url: `https://teklrn.com/social/post/${params.id}`,
      siteName: "Teklrn Social",
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: title,
      description: body || "A post on Teklrn Social",
      images: [ogUrl],
    },
  };
}

export default function PostPage({ params }: { params: { id: string } }) {
  return <PostRedirect id={params.id} />;
}
