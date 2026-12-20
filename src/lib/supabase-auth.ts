import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

/**
 * Cookie-based Supabase client for server-side (Route Handlers / Server
 * Components). Reads the user session from cookies so auth.uid() is set and
 * RLS is enforced per-user, and writes refreshed sessions back to cookies
 * (works in Route Handlers; the setAll is a no-op in read-only Server
 * Components).
 */
export function createAuthClient(): SupabaseClient | null {
  if (!url || !key) return null;
  const cookieStore = cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Safe to ignore when called from a read-only Server Component.
        }
      },
    },
  });
}
