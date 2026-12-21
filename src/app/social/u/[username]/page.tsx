import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  fetchPostsByAuthor,
  fetchProfileByUsername,
  type PublicPost,
} from "@/lib/social-public";
import { profileJsonLd, profileMetadata } from "@/lib/seo";
import Avatar from "@/components/social/Avatar";
import RecommendedTools from "@/components/social/RecommendedTools";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { username: string };
}): Promise<Metadata> {
  const profile = await fetchProfileByUsername(params.username);
  if (!profile) return { title: "Profile not found — Teklrn Social" };
  return profileMetadata(profile);
}

function PostCard({ post }: { post: PublicPost }) {
  const handle = post.author_username?.replace(/^@/, "");
  return (
    <Link
      href={`/social/post/${post.id}`}
      className="block rounded-2xl border border-white/10 bg-white/[0.02] p-4 transition-colors hover:border-brand-blue/40 hover:bg-white/[0.04]"
    >
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <span className="font-semibold text-gray-200">{post.author_name ?? "Anonymous"}</span>
        {handle && <span>@{handle}</span>}
        <span>·</span>
        <span>{new Date(post.created_at).toLocaleDateString()}</span>
        {post.is_paid && (
          <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
            Paid
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm text-gray-200">{post.body}</p>
      {post.img_url && (
        <img
          src={post.img_url}
          alt=""
          loading="lazy"
          className="mt-3 aspect-[16/9] w-full rounded-xl border border-white/10 bg-white/5 object-cover"
        />
      )}
      <p className="mt-2 text-xs text-gray-500">
        {(post.like_count ?? 0)} likes · {(post.repost_count ?? 0)} reposts ·{" "}
        {(post.comment_count ?? 0)} comments
      </p>
    </Link>
  );
}

export default async function ProfilePage({
  params,
}: {
  params: { username: string };
}) {
  const profile = await fetchProfileByUsername(params.username);
  if (!profile) notFound();

  const posts = await fetchPostsByAuthor(profile.id, 50);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd(profile)) }}
      />
      <Link href="/social" className="text-sm text-brand-blue hover:underline">
        ← Back to Social
      </Link>

      <header className="mt-4 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <Avatar
          persona={{
            name: profile.name,
            handle: profile.username?.replace(/^@/, "") || profile.id.slice(0, 8),
            from: profile.from_color,
            to: profile.to_color,
            verified: profile.verified,
          }}
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-white">{profile.name}</h1>
          <p className="text-sm text-gray-400">
            @{profile.username ?? profile.id.slice(0, 8)}
            {profile.verified && <span className="ml-1 text-brand-blue">●</span>}
          </p>
          {profile.interests?.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {profile.interests.map((i) => (
                <span key={i} className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-gray-300">
                  {i}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-white">Posts</h2>
        {posts.length === 0 ? (
          <p className="text-gray-400">No public posts yet.</p>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <RecommendedTools />
      </section>
    </main>
  );
}