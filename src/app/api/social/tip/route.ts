import { NextRequest, NextResponse } from "next/server";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";
import { createCheckoutSession, getOrCreateCustomer } from "@/lib/stripe";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const auth = supabaseRequest();
    const user = await getRequestUser(auth);
    if (!user || !auth) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const creatorId = String(body.creatorId ?? "");
    const postId = body.postId ? String(body.postId) : null;
    const amountCents = Number(body.amountCents ?? 0);

    if (!UUID_RE.test(creatorId)) {
      return NextResponse.json({ error: "Invalid creator ID" }, { status: 400 });
    }
    if (creatorId === user.id) {
      return NextResponse.json({ error: "Cannot tip yourself" }, { status: 400 });
    }
    if (postId && !UUID_RE.test(postId)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }
    if (!Number.isFinite(amountCents) || amountCents < 100 || amountCents > 500000) {
      return NextResponse.json({ error: "Tip must be between $1 and $5,000" }, { status: 400 });
    }

    const {
      data: { user: full },
    } = await auth.auth.getUser();
    const customerId = await getOrCreateCustomer(user.id, full?.email);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com").replace(/\/+$/, "");

    const url = await createCheckoutSession({
      mode: "payment",
      amountCents: Math.round(amountCents),
      productName: "Tip on Teklrn Social",
      customerId,
      userId: user.id,
      successUrl: `${appUrl}/social?tip=success`,
      cancelUrl: `${appUrl}/social?tip=canceled`,
      metadata: {
        type: "tip",
        userId: user.id,
        creatorId,
        ...(postId ? { postId } : {}),
      },
    });

    return NextResponse.json({ url });
  } catch (err) {
    console.error("Tip checkout error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 },
    );
  }
}