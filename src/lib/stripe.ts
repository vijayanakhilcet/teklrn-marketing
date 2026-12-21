/* eslint-disable @typescript-eslint/no-explicit-any -- Stripe JSON shapes are dynamic. */
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.stripe.com/v1";

function secretKey(): string {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured.");
  return key;
}

async function stripeRequest(
  path: string,
  params: Record<string, string>,
  method: "POST" | "GET" = "POST",
): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: method === "POST" ? new URLSearchParams(params) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(`Stripe ${res.status}: ${JSON.stringify(data?.error ?? data)}`);
  }
  return data;
}

export type CheckoutParams = {
  mode: "subscription" | "payment";
  priceId?: string;
  amountCents?: number;
  productName?: string;
  customerId?: string;
  customerEmail?: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
  subscriptionMetadata?: Record<string, string>;
};

export async function createCheckoutSession(params: CheckoutParams): Promise<string> {
  const form: Record<string, string> = {
    mode: params.mode,
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    "client_reference_id": params.userId,
    "metadata[userId]": params.userId,
    ...Object.fromEntries(
      Object.entries(params.metadata ?? {}).map(([k, v]) => [`metadata[${k}]`, v]),
    ),
    ...Object.fromEntries(
      Object.entries(params.subscriptionMetadata ?? {}).map(([k, v]) => [
        `subscription_data.metadata[${k}]`,
        v,
      ]),
    ),
  };

  if (params.customerId) {
    form.customer = params.customerId;
  } else if (params.customerEmail) {
    form.customer_email = params.customerEmail;
  }

  if (params.mode === "subscription") {
    if (!params.priceId) throw new Error("Missing Stripe price ID for subscription.");
    form["line_items[0][price]"] = params.priceId;
    form["line_items[0][quantity]"] = "1";
  } else {
    if (!params.amountCents || !params.productName) {
      throw new Error("Missing amount/product for payment session.");
    }
    form["line_items[0][price_data][currency]"] = "usd";
    form["line_items[0][price_data][unit_amount]"] = String(params.amountCents);
    form["line_items[0][price_data][product_data][name]"] = params.productName;
    form["line_items[0][quantity]"] = "1";
  }

  const session = await stripeRequest("/checkout/sessions", form);
  return session.url as string;
}

export async function getOrCreateCustomer(userId: string, email?: string): Promise<string> {
  const query = `metadata['userId']:'${userId}'`;
  const res = await fetch(
    `${API}/customers/search?query=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${secretKey()}` } },
  );
  if (res.ok) {
    const data = (await res.json()) as { data?: { id: string }[] };
    if (data.data?.[0]?.id) return data.data[0].id;
  }
  const form: Record<string, string> = { "metadata[userId]": userId, "metadata[source]": "teklrn-social" };
  if (email) form.email = email;
  const customer = await stripeRequest("/customers", form);
  return customer.id as string;
}

export async function createPortalSession(customerId: string, returnUrl: string): Promise<string> {
  const session = await stripeRequest("/billingportal/sessions", {
    customer: customerId,
    return_url: returnUrl,
  });
  return session.url as string;
}

export async function retrieveSubscription(subscriptionId: string): Promise<any> {
  return stripeRequest(`/subscriptions/${subscriptionId}`, {}, "GET");
}

export function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
): boolean {
  if (!header) return false;
  const parts = header.split(",").map((piece) => piece.split("="));
  const timestamp = parts.find(([k]) => k === "t")?.[1];
  const signature = parts.find(([k]) => k === "v1")?.[1];
  if (!timestamp || !signature) return false;

  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const signatureBuffer = Buffer.from(signature, "utf8");
  return (
    expectedBuffer.length === signatureBuffer.length &&
    timingSafeEqual(expectedBuffer, signatureBuffer)
  );
}

export function platformFeeCents(amountCents: number, rate = Number(process.env.STRIPE_PLATFORM_FEE_RATE ?? "0.12")): number {
  return Math.floor(amountCents * rate);
}