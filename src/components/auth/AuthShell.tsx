import Link from "next/link";
import { Logo } from "@/components/Wordmark";
import { Footer } from "@/components/shell/Footer";

/** Login / sign-up frame: centred white card on the grey app background (OneStop style). */
export function AuthShell({ tag, title, sub, children }: { tag?: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between px-5 sm:px-8">
        <Logo />
        <Link href="/" className="text-sm font-semibold text-ink-soft hover:text-ink">← Back to studying</Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 sm:pt-12">
        <div className="card w-full max-w-[400px] p-7 sm:p-8">
          {tag && <p className="tag">{tag}</p>}
          <h1 className="mt-2 text-[22px] font-extrabold tracking-tight2">{title}</h1>
          {sub && <p className="mt-1.5 text-sm text-ink-soft">{sub}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
