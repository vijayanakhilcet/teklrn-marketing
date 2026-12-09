import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);

// Null when Supabase env vars are not set — the app then uses the local demo.
export const supabase: SupabaseClient | null = configured
  ? createClient(url!, key!)
  : null;