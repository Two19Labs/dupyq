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
            <Link href="/dashboard" className="btn-primary btn-sm">My progress</Link>
          ) : (
            <Link href="/login" className="btn-primary btn-sm">Log in to track</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
