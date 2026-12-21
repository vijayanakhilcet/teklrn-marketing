import { NextRequest, NextResponse } from "next/server";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";
import { createCheckoutSession, getOrCreateCustomer } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = supabaseRequest();
    const user = await getRequestUser(auth);
    if (!user || !auth) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const plan = body?.plan === "team" ? "team" : "pro";
    const priceId =
      plan === "team"
        ? process.env.STRIPE_PRICE_TEAM_MONTHLY
        : process.env.STRIPE_PRICE_PRO_MONTHLY;

    if (!priceId) {
      return NextResponse.json(
        { error: "Stripe is not configured for this plan. Set STRIPE_PRICE_PRO_MONTHLY." },
        { status: 503 },
      );
    }

    const {
      data: { user: full },
    } = await auth.auth.getUser();
    const customerId = await getOrCreateCustomer(user.id, full?.email);

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com").replace(/\/+$/, "");
    const url = await createCheckoutSession({
      mode: "subscription",
      priceId,
      customerId,
      userId: user.id,
      successUrl: `${appUrl}/billing/success`,
      cancelUrl: `${appUrl}/billing/canceled`,
      metadata: { plan, type: "subscription" },
      subscriptionMetadata: { plan, userId: user.id },
    });

    return NextResponse.json({ url });
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 },
    );
  }
}