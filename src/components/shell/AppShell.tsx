import Link from "next/link";
import { Logo } from "@/components/Wordmark";
import { getSession, isStaff } from "@/lib/auth";
import { SideNav, TabBar } from "./SideNav";
import { Footer } from "./Footer";

/** OneStop-style frame: left sidebar on desktop, top bar + bottom tabs on phones. */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSession();
  const name = profile?.full_name || user?.email?.split("@")[0];

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col border-r border-line bg-paper px-3.5 py-6 lg:flex">
        <Logo className="px-2.5" />
        <SideNav />
        {isStaff(profile) && (
          <Link href="/admin" className="mt-4 flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-ink-soft hover:bg-hover hover:text-ink">
            <span className="pill-grey">CMS</span> Team panel
          </Link>
        )}

        <div className="mt-auto space-y-2.5">
          <Link href="/about" className="block rounded-[10px] border border-line bg-card px-3 py-2 text-sm text-ink hover:border-ink-faint">
            What is PaperWise?
          </Link>
          <p className="px-1 text-xs text-ink-soft">
            <Link href="/about" className="hover:text-ink">About</Link> · <a href="mailto:connect@two19labs.in" className="hover:text-ink">Contact &amp; support</a>
          </p>
          {user ? (
            <Link href="/account" className="flex items-center gap-3 rounded-[10px] border border-line bg-card px-3 py-2.5 hover:border-ink-faint">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue text-sm font-bold uppercase text-white">{name?.[0] ?? "?"}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{name}</span>
                <span className="block text-[11px] text-ink-soft">Account &amp; settings</span>
              </span>
            </Link>
          ) : (
            <Link href="/signup" className="flex items-center gap-3 rounded-[10px] border border-line bg-card px-3 py-2.5 hover:border-ink-faint">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
              </span>
              <span>
                <span className="block text-sm font-bold">Log In / Sign Up</span>
                <span className="block text-[11px] text-ink-soft">Track your progress</span>
              </span>
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/90 px-4 backdrop-blur lg:hidden">
          <Logo />
          {user ? (
            <Link href="/account" className="flex h-8 w-8 items-center justify-center rounded-full bg-blue text-sm font-bold uppercase text-white">{name?.[0] ?? "?"}</Link>
          ) : (
            <Link href="/signup" className="btn-primary btn-sm">Sign up</Link>
          )}
        </header>
        <main className="flex-1 px-4 pb-24 pt-6 sm:px-8 lg:pb-10 lg:pt-8">{children}</main>
        <Footer />
      </div>
      <TabBar />
    </div>
  );
}
