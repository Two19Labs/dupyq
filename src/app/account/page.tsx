import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SEMESTERS, type College, type Programme } from "@/lib/types";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

async function saveProfile(f: FormData) {
  "use server";
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/account");
  const v = (k: string) => { const x = f.get(k); return typeof x === "string" && x.trim() ? x.trim() : null; };
  await sb.from("profiles").update({
    full_name: v("full_name"), college_id: v("college_id"), programme_id: v("programme_id"),
    semester: v("semester") ? Number(v("semester")) : null,
  }).eq("id", user.id);
  revalidatePath("/account");
  revalidatePath("/dashboard");
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/account");
  await searchParams;
  const sb = await createClient();
  const [{ data: c }, { data: p }] = await Promise.all([
    sb.from("colleges").select("*").order("short_name"),
    sb.from("programmes").select("*").order("short_name"),
  ]);
  const colleges = (c ?? []) as College[];
  const programmes = (p ?? []) as Programme[];
  const google = user.app_metadata?.providers?.includes?.("google");
  const hasPassword = user.app_metadata?.providers?.includes?.("email");

  return (
    <>
      <SiteHeader />
      <main className="container-x max-w-2xl py-10">
        <p className="tag">Account</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight2">Your account</h1>
        <p className="mt-1 text-sm text-ink-soft">{user.email}{google && " · signed in with Google"}</p>

        <section className="card mt-8 p-6">
          <h2 className="font-bold">Profile</h2>
          <form action={saveProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label" htmlFor="full_name">Name</label>
              <input id="full_name" name="full_name" defaultValue={profile?.full_name ?? ""} className="input" /></div>
            <div><label className="label" htmlFor="college_id">College</label>
              <select id="college_id" name="college_id" defaultValue={profile?.college_id ?? ""} className="input">
                <option value="">—</option>{colleges.map((x) => <option key={x.id} value={x.id}>{x.short_name ?? x.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="programme_id">Course</label>
              <select id="programme_id" name="programme_id" defaultValue={profile?.programme_id ?? ""} className="input">
                <option value="">—</option>{programmes.map((x) => <option key={x.id} value={x.id}>{x.short_name ?? x.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="semester">Semester</label>
              <select id="semester" name="semester" defaultValue={profile?.semester ?? ""} className="input">
                <option value="">—</option>{SEMESTERS.map((s) => <option key={s} value={s}>Sem {s}</option>)}
              </select></div>
            <div className="flex items-end"><button className="btn-primary btn-sm">Save profile</button></div>
          </form>
        </section>

        <section className="card mt-6 p-6">
          <h2 className="font-bold">{hasPassword ? "Change password" : "Set a password"}</h2>
          <p className="mb-4 mt-1 text-xs text-ink-soft">
            {hasPassword ? "For your security we'll email you a 6-digit code first." : "You signed up with Google. Set a password to also log in with email."}
          </p>
          <ChangePasswordForm email={user.email ?? ""} />
        </section>

        <form action="/auth/signout" method="post" className="mt-6">
          <button className="btn-ghost btn-sm">Log out</button>
        </form>
      </main>
      <SiteFooter />
    </>
  );
}
