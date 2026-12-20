import { createBrowserClient } from "@supabase/ssr";

type BrowserClient = ReturnType<typeof createBrowserClient>;

let client: BrowserClient | null | undefined;

export function supabaseBrowser(): BrowserClient | null {
  if (client !== undefined) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

  if (!url || !key) {
    client = null;
    return client;
  }

  client = createBrowserClient(url, key);
  return client;
}