/* eslint-disable @typescript-eslint/no-explicit-any -- Stripe event objects are dynamic. */
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { retrieveSubscription, verifyStripeSignature } from "@/lib/stripe";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type SubRow = {
  user_id: string;
  provider: string;
  customer_id: string | null;
  subscription_id: string | null;
  plan: string;
  status: string;
  price_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

function planFromPrice(priceId: string | null, fallback?: string | null): string {
  if (priceId && priceId === process.env.STRIPE_PRICE_TEAM_MONTHLY) return "team";
  if (priceId && priceId === process.env.STRIPE_PRICE_PRO_MONTHLY) return "pro";
  return fallback ?? "pro";
}

function periodEnd(sub: any): string | null {
  const value = sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end;
  return value ? new Date(value * 1000).toISOString() : null;
}

async function saveSubscription(db: any, row: SubRow) {
  const { data: existing } = await db
    .from("subscriptions")
    .select("id")
    .eq("subscription_id", row.subscription_id)
    .maybeSingle();

  if (existing) {
    await db
      .from("subscriptions")
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
  } else {
    await db.from("subscriptions").insert(row);
  }
}

async function syncSubscription(db: any, sub: any, fallbackUserId?: string) {
  const userId = sub?.metadata?.userId ?? fallbackUserId;
  if (!userId) return;

  const priceId = sub?.items?.data?.[0]?.price?.id ?? null;
  const plan = sub?.metadata?.plan ?? planFromPrice(priceId);
  const row: SubRow = {
    user_id: userId,
    provider: "stripe",
    customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
    subscription_id: sub.id,
    plan,
    status: sub.status,
    price_id: priceId,
    current_period_end: periodEnd(sub),
    cancel_at_period_end: Boolean(sub.cancel_at_period_end),
  };

  await saveSubscription(db, row);

  const active = sub.status === "active" || sub.status === "trialing";
  const grant = ["pro", "team", "pro_trial"].includes(plan);
  if (active && grant) {
    await db.from("profiles").update({ pro_until: row.current_period_end }).eq("id", userId);
    if (plan !== "pro_trial") {
      await db.from("profiles").update({ verified: true }).eq("id", userId);
    }
  } else if (sub.status === "canceled" && grant) {
    await db.from("profiles").update({ pro_until: null }).eq("id", userId);
  }
}

async function handleCheckoutCompleted(db: any, session: any) {
  const meta = session.metadata ?? {};
  const type = meta.type ?? (session.mode === "subscription" ? "subscription" : "payment");
  const userId = meta.userId ?? session.client_reference_id;

  if (session.mode === "subscription" || type === "subscription") {
    const subscriptionId =
      typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (subscriptionId) {
      const sub = await retrieveSubscription(subscriptionId);
      await syncSubscription(db, sub, userId);
    }
    return;
  }

  if (type === "post_unlock") {
    const postId = meta.postId;
    if (postId && userId) {
      await db.from("post_unlocks").upsert(
        { post_id: postId, user_id: userId },
        { onConflict: "post_id,user_id" },
      );
    }
    return;
  }

  if (type === "tip") {
    const creatorId = meta.creatorId;
    const amount = Number(session.amount_total ?? 0);
    if (creatorId && amount > 0 && userId) {
      await db.from("tips").insert({
        post_id: meta.postId ?? null,
        creator_id: creatorId,
        buyer_id: userId,
        amount_cents: amount,
        platform_fee_cents: Math.floor(amount * Number(process.env.STRIPE_PLATFORM_FEE_RATE ?? "0.12")),
        provider: "stripe",
        provider_ref: session.payment_intent ?? null,
        status: "succeeded",
      });
    }
    return;
  }

if (type === "sponsorship") {
    const sponsorshipId = meta.sponsorshipId;
    if (!sponsorshipId || !userId) return;

    const { data: existing } = await db
      .from("sponsorships")
      .select("id")
      .eq("id", sponsorshipId)
      .maybeSingle();
    if (!existing) return;

    await db
      .from("sponsorships")
      .update({ status: "active", updated_at: new Date().toISOString() })
      .eq("id", sponsorshipId);
    return;
  }
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET not configured" }, { status: 500 });

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!verifyStripeSignature(payload, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: any;
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const db = supabaseServer();
  if (!db) return NextResponse.json({ error: "Service role not configured" }, { status: 503 });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        await handleCheckoutCompleted(db, event.data.object);
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await syncSubscription(db, event.data.object);
        break;
      }
      case "invoice.payment_failed": {
        const subscriptionId = event.data.object?.subscription;
        if (subscriptionId) {
          const sub = await retrieveSubscription(
            typeof subscriptionId === "string" ? subscriptionId : subscriptionId.id,
          );
          await syncSubscription(db, sub);
        }
        break;
      }
      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook error:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}