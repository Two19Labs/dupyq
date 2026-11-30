import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "CMS" };

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/questions", label: "Questions" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/papers", label: "Exam papers" },
  { href: "/admin/subjects", label: "Subjects & units" },
  { href: "/admin/colleges", label: "Colleges & courses" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured) return <SetupNotice />;
  const { profile } = await requireStaff();
  const sb = await createClient();
  const { count: openReports } = await sb.from("question_reports").select("id", { count: "exact", head: true }).eq("status", "open");
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-card p-4 md:flex">
        <div className="flex items-center gap-2 px-2">
          <Wordmark href="/admin" />
          <span className="rounded-pill bg-ink px-2 py-0.5 font-mono text-[10px] uppercase text-paper">CMS</span>
        </div>
        <nav className="mt-8 space-y-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper hover:text-ink">
              {n.label}
              {n.href === "/admin/reports" && !!openReports && (
                <span className="rounded-pill bg-red-600 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">{openReports}</span>
              )}
            </Link>
          ))}
        </nav>
        <Link href="/admin/questions/new" className="btn-blue mt-6">+ Add question</Link>
        <div className="mt-auto space-y-2 border-t border-line pt-4 text-xs text-ink-soft">
          <p className="px-2">{profile?.full_name} · <span className="font-mono uppercase">{profile?.role}</span></p>
          <Link href="/" className="block px-2 hover:text-ink">View student site →</Link>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 overflow-x-auto border-b border-line bg-card px-4 py-2 md:hidden">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="chip shrink-0">{n.label}</Link>)}
        </div>
        <main className="mx-auto max-w-6xl p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
