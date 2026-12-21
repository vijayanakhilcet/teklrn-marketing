import { NextResponse } from "next/server";
import { getRequestUser, supabaseRequest } from "@/lib/supabase-request";
import { createPortalSession, getOrCreateCustomer } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const auth = supabaseRequest();
    const user = await getRequestUser(auth);
    if (!user || !auth) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const {
      data: { user: full },
    } = await auth.auth.getUser();
    const customerId = await getOrCreateCustomer(user.id, full?.email);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com").replace(/\/+$/, "");

    const url = await createPortalSession(customerId, `${appUrl}/billing`);
    return NextResponse.json({ url });
  } catch (err) {
    console.error("Portal error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Portal failed" },
      { status: 500 },
    );
  }
}