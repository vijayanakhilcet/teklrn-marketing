import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";
import { createCheckoutSession, getOrCreateCustomer } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = supabaseRequest();
    const user = await getRequestUser(auth);
    if (!user || !auth) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    if (!supabase) return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });

    const { data: post } = await supabase
      .from("posts")
      .select("id, is_paid, price_cents, author_id")
      .eq("id", params.id)
      .maybeSingle();

    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });
    if (!post.is_paid || !post.price_cents) {
      return NextResponse.json({ error: "Post is not paid" }, { status: 400 });
    }
    if (post.author_id === user.id) {
      return NextResponse.json({ error: "You are the author" }, { status: 409 });
    }

    const { data: unlock } = await auth
      .from("post_unlocks")
      .select("post_id")
      .eq("post_id", post.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (unlock) return NextResponse.json({ error: "Already unlocked" }, { status: 409 });

    const {
      data: { user: full },
    } = await auth.auth.getUser();
    const customerId = await getOrCreateCustomer(user.id, full?.email);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com").replace(/\/+$/, "");

    const url = await createCheckoutSession({
      mode: "payment",
      amountCents: Number(post.price_cents),
      productName: "Premium post",
      customerId,
      userId: user.id,
      successUrl: `${appUrl}/social/post/${post.id}?unlocked=1`,
      cancelUrl: `${appUrl}/social/post/${post.id}`,
      metadata: { type: "post_unlock", userId: user.id, postId: post.id },
    });

    return NextResponse.json({ url });
  } catch (err) {
    console.error("Post checkout error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 },
    );
  }
}