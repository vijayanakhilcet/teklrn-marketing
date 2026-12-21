import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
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
    const sponsorshipId = body.sponsorshipId as string | undefined;
    const sponsorName = String(body.sponsorName ?? "").trim();
    const sponsorUrl = String(body.sponsorUrl ?? "").trim();
    const cta = String(body.cta ?? "Learn more").trim();
    const message = String(body.body ?? "").trim();
    const imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
    const targetTopics = Array.isArray(body.targetTopics) ? body.targetTopics.map(String) : [];
    const budgetCents = Number(body.budgetCents ?? 0);
    const dailyRateCents =
      body.dailyRateCents == null || body.dailyRateCents === ""
        ? null
        : Number(body.dailyRateCents);

    if (!sponsorshipId || !UUID_RE.test(sponsorshipId)) {
      return NextResponse.json({ error: "Invalid sponsorship ID" }, { status: 400 });
    }
    if (sponsorName.length < 2 || sponsorName.length > 80) {
      return NextResponse.json({ error: "Sponsor name must be 2-80 characters" }, { status: 400 });
    }
    if (!/^https?:\/\//i.test(sponsorUrl)) {
      return NextResponse.json({ error: "Sponsor URL must be http(s)" }, { status: 400 });
    }
    if (message.length < 20 || message.length > 2000) {
      return NextResponse.json({ error: "Promo text must be 20-2000 characters" }, { status: 400 });
    }
    if (!Number.isFinite(budgetCents) || budgetCents < 100 || budgetCents > 10_000_000) {
      return NextResponse.json({ error: "Budget must be between $1 and $100,000" }, { status: 400 });
    }
    if (dailyRateCents !== null && (!Number.isFinite(dailyRateCents) || dailyRateCents < 0)) {
      return NextResponse.json({ error: "Invalid daily rate" }, { status: 400 });
    }

    const db = supabaseServer();
    if (!db) return NextResponse.json({ error: "Service role not configured" }, { status: 503 });

    const { error: insertError } = await db.from("sponsorships").insert({
      id: sponsorshipId,
      sponsor_name: sponsorName,
      sponsor_handle: body.sponsorHandle ? String(body.sponsorHandle).slice(0, 64) : null,
      sponsor_url: sponsorUrl,
      cta: cta.slice(0, 80),
      body: message,
      image_url: imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : null,
      target_topics: targetTopics.slice(0, 10),
      budget_cents: Math.round(budgetCents),
      daily_rate_cents: dailyRateCents != null ? Math.round(dailyRateCents) : null,
      status: "pending",
      created_by: user.id,
    });
    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ error: "Sponsorship ID already used" }, { status: 409 });
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const {
      data: { user: full },
    } = await auth.auth.getUser();
    const customerId = await getOrCreateCustomer(user.id, full?.email);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com").replace(/\/+$/, "");

    const url = await createCheckoutSession({
      mode: "payment",
      amountCents: Math.round(budgetCents),
      productName: `Promoted post — ${sponsorName}`,
      customerId,
      userId: user.id,
      successUrl: `${appUrl}/social/promote?status=success`,
      cancelUrl: `${appUrl}/social/promote?status=canceled`,
      metadata: {
        type: "sponsorship",
        userId: user.id,
        sponsorshipId,
      },
    });

    return NextResponse.json({ url });
  } catch (err) {
    console.error("Sponsorship checkout error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 },
    );
  }
}