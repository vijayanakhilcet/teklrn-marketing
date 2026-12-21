import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchPostById } from "@/lib/social-public";
import { postJsonLd, postMetadata } from "@/lib/seo";
import PostDetailClient from "@/components/social/PostDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const post = await fetchPostById(params.id);
  if (!post) return { title: "Post not found — Teklrn Social" };
  return postMetadata(post);
}

export default async function PostPage({
  params,
}: {
  params: { id: string };
}) {
  const post = await fetchPostById(params.id);
  if (!post) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(postJsonLd(post)) }}
      />
      <PostDetailClient id={post.id} />
    </>
  );
}