import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);

// Null when Supabase env vars are not set — the app then uses the local demo.
export const supabase: SupabaseClient | null = configured
  ? createClient(url!, key!)
  : null;

let serverClient: SupabaseClient | null | undefined;

/**
 * Server/CLI client: uses SUPABASE_SERVICE_ROLE_KEY when set (bypasses RLS
 * for trusted server-side writes such as the x-video workflows), otherwise
 * falls back to the anon client. Never call from client components with
 * intent to expose the key — in the browser the env var is undefined and
 * this simply returns the anon client.
 */
export function supabaseServer(): SupabaseClient | null {
  if (serverClient !== undefined) return serverClient;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
  if (url && serviceKey) {
    serverClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } else {
    serverClient = supabase;
  }
  return serverClient;
}
