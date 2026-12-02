import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";

/**
 * Cookie-less anon client for PUBLIC data only (RLS: published questions, catalog, papers).
 * Results are identical for every visitor, so they can be cached and shared (see `cached` in lib/data.ts).
 * Never use it for anything user-specific.
 */
let client: ReturnType<typeof createClient> | null = null;
export function publicClient() {
  return (client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }));
}
