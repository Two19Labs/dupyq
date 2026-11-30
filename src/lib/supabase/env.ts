// Public Supabase config. The publishable (anon) key is designed to be exposed in the browser;
// Row Level Security in the database is what protects data. Env vars override these defaults.
const DEFAULT_URL = "https://tsdurksdehkipgnsucwz.supabase.co";
const DEFAULT_PUBLISHABLE_KEY = "sb_publishable_Z9jG_xTMGiL8d17W8Wt4LA_3o4ea0Oa";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_PUBLISHABLE_KEY;
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Public download URL for a past-paper PDF in the `papers` storage bucket. */
export function pdfUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/papers/${path.split("/").map(encodeURIComponent).join("/")}`;
}
