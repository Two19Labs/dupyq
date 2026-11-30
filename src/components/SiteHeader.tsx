import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { getSession, isStaff } from "@/lib/auth";

export async function SiteHeader() {
  const { user, profile } = await getSession();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
      <div className="container-x flex h-14 items-center justify-between gap-4">
        <Wordmark />
        <nav className="flex items-center gap-2 text-sm">
          {isStaff(profile) && <Link href="/admin" className="btn-ghost btn-sm">CMS</Link>}
          {user ? (
            <><Link href="/account" className="btn-ghost btn-sm">Account</Link><Link href="/dashboard" className="btn-primary btn-sm">My progress</Link></>
          ) : (
            <><Link href="/login" className="btn-ghost btn-sm">Log in</Link><Link href="/signup" className="btn-primary btn-sm">Sign up free</Link></>
          )}
        </nav>
      </div>
    </header>
  );
}
