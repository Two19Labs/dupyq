import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { supabaseConfigured } from "./supabase/env";
import type { Profile } from "./types";

export async function getSession() {
  if (!supabaseConfigured) return { user: null, profile: null as Profile | null };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { user, profile: (profile as Profile | null) ?? null };
}

export function isStaff(profile: Profile | null) {
  return profile?.role === "admin" || profile?.role === "editor";
}

/** For admin pages and actions: must be signed in with an editor or admin role. */
export async function requireStaff() {
  const session = await getSession();
  if (!session.user) redirect("/login?next=/admin");
  if (!isStaff(session.profile)) redirect("/no-access");
  return session;
}
