import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const LISTING_IMAGES_BUCKET = "listing-images";

let client: SupabaseClient | null = null;

/**
 * Returns a Supabase client that uses the public (anon / publishable) key.
 * Access is governed by the Row Level Security policies in supabase-schema.sql,
 * so the same client is safe to use on the server and in the browser.
 *
 * The client is created lazily so a missing env var fails at request time
 * with a clear message instead of breaking `next build`.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase configuration. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
