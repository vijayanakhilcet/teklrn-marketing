#!/usr/bin/env tsx
/**
 * Verify the Stripe webhook signature handling and a post-unlock side effect.
 *
 * Required env:
 *   STRIPE_WEBHOOK_SECRET   — same secret configured in Stripe/endpoint
 *   SUPABASE_URL            — project URL
 *   SUPABASE_SERVICE_ROLE_KEY — server-only key (to read post_unlocks)
 *   VERIFY_USER_ID / VERIFY_POST_ID — UUIDs to create an unlock for
 *
 * Run the app (npm run dev) and then:
 *   STRIPE_WEBHOOK_SECRET=whsec_... npm run verify:billing
 */

import { createHmac } from "node:crypto";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const SECRET = process.env.STRIPE_WEBHOOK_SECRET;
const USER_ID = process.env.VERIFY_USER_ID;
const POST_ID = process.env.VERIFY_POST_ID;

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function sign(payload: string, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

function event(postId: string, userId: string) {
  return {
    id: `evt_verify_${Date.now()}`,
    object: "event",
    api_version: "2024-06-20",
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_verify_${Date.now()}`,
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        amount_total: 500,
        currency: "usd",
        metadata: { type: "post_unlock", userId, postId },
      },
    },
  };
}

async function main() {
  if (!SECRET) {
    console.error("STRIPE_WEBHOOK_SECRET is not set; skipping.");
    process.exit(1);
  }

  if (!USER_ID || !POST_ID) {
    console.error("Set VERIFY_USER_ID and VERIFY_POST_ID to a real user/post pair.");
    process.exit(1);
  }

  const payload = JSON.stringify(event(POST_ID, USER_ID));

  // 1. Invalid signature must be rejected.
  const bad = await fetch(`${BASE}/api/billing/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "stripe-signature": sign(payload, "wrong_secret") },
    body: payload,
  });
  check("invalid signature rejected (400)", bad.status === 400, String(bad.status));

  // 2. Valid signature should be acknowledged (200).
  const good = await fetch(`${BASE}/api/billing/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "stripe-signature": sign(payload, SECRET) },
    body: payload,
  });
  check("valid signature accepted (200)", good.ok, String(good.status));

  // 3. Verify the unlock row when service credentials are available.
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const res = await fetch(
      `${process.env.SUPABASE_URL}/rest/v1/post_unlocks?select=post_id,user_id&post_id=eq.${POST_ID}&user_id=eq.${USER_ID}&limit=1`,
      {
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      },
    );
    if (res.ok) {
      const data = (await res.json()) as unknown[];
      check("post_unlocks row written", data.length > 0, JSON.stringify(data));
    } else {
      check("post_unlocks readable via PostgREST", false, String(res.status));
    }
  } else {
    console.log("SKIP  post_unlocks row check (set SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
  }
}

main()
  .then(() => {
    if (failures > 0) {
      console.error(`\n${failures} check(s) failed`);
      process.exit(1);
    }
    console.log("\nBilling webhook checks passed.");
  })
  .catch((err) => {
    console.error("Verification error:", err);
    process.exit(1);
  });