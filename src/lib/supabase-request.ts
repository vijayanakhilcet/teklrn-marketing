import { createAuthClient } from "@/lib/supabase-auth";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Per-request authenticated Supabase client backed by cookies.
 * Returns null when Supabase isn't configured or there's no session.
 */
export function supabaseRequest(): SupabaseClient | null {
  return createAuthClient();
}

/** Resolve the logged-in user from the request, or null. */
export async function getRequestUser(
  client: SupabaseClient | null
): Promise<{ id: string } | null> {
  if (!client) return null;
  try {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return null;
    return { id: user.id };
  } catch {
    return null;
  }
}
