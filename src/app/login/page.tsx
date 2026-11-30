import { SiteHeader } from "@/components/SiteHeader";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return (
    <>
      <SiteHeader />
      <main className="container-x flex justify-center py-16">
        <div className="card w-full max-w-sm p-8">
          <p className="tag">Track your prep</p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight2">Studying is free. Tracking needs an account.</h1>
          <p className="mt-2 text-sm text-ink-soft">Mark questions practiced, flag doubts, bookmark, and save your filters.</p>
          <div className="mt-6"><LoginForm next={safeNext} /></div>
        </div>
      </main>
    </>
  );
}
