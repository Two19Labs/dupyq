import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "CMS" };

type NavItem = { href: string; label: string; badge?: "review" | "reports" };
const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "", items: [{ href: "/admin", label: "Overview" }] },
  { title: "Content", items: [
    { href: "/admin/questions", label: "Questions" },
    { href: "/admin/questions?status=review", label: "Review queue", badge: "review" },
    { href: "/admin/import", label: "Import" },
  ] },
  { title: "Catalogue", items: [
    { href: "/admin/papers", label: "Exam papers" },
    { href: "/admin/subjects", label: "Subjects & units" },
    { href: "/admin/colleges", label: "Colleges & degrees" },
  ] },
  { title: "Students", items: [{ href: "/admin/reports", label: "Reports", badge: "reports" }] },
];
const NAV = GROUPS.flatMap((g) => g.items);

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured) return <SetupNotice />;
  const { profile } = await requireStaff();
  const sb = await createClient();
  const [{ count: openReports }, { count: inReview }] = await Promise.all([
    sb.from("question_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    sb.from("questions").select("id", { count: "exact", head: true }).eq("status", "review"),
  ]);
  const badges: Record<string, number> = { reports: openReports ?? 0, review: inReview ?? 0 };
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-paper p-4 md:flex">
        <div className="flex items-center gap-2 px-2">
          <Wordmark href="/admin" />
          <span className="pill-blue">CMS</span>
        </div>
        <nav className="mt-6 space-y-4">
          {GROUPS.map((g) => (
            <div key={g.title || "top"}>
              {g.title && <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-wider text-ink-faint">{g.title}</p>}
              <div className="space-y-0.5">
                {g.items.map((n) => {
                  const b = n.badge ? badges[n.badge] : 0;
                  return (
                    <Link key={n.href} href={n.href} className="flex items-center justify-between rounded-lg px-3 py-1.5 text-sm font-medium text-ink-soft hover:bg-hover hover:text-ink">
                      {n.label}
                      {b > 0 && <span className={n.badge === "reports" ? "pill-red" : "pill-amber"}>{b}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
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
