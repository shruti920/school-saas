import { createBrowserClient } from "@supabase/ssr";

let browserClient;

/**
 * Browser Supabase client. Uses cookies (via @supabase/ssr) so the session is
 * shared with the server/proxy. Always use this in client components — a plain
 * `@supabase/supabase-js` client does NOT see the logged-in session, so every
 * query would run as an anonymous user and be blocked by RLS.
 */
export function createClient() {
  if (!browserClient) {
    browserClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  }
  return browserClient;
}

export const supabase = createClient();
