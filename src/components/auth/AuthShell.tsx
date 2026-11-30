import { SiteHeader } from "@/components/SiteHeader";

export function AuthShell({ tag, title, sub, children }: { tag: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="container-x flex justify-center py-12 sm:py-16">
        <div className="card w-full max-w-sm p-7 sm:p-8">
          <p className="tag">{tag}</p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight2">{title}</h1>
          {sub && <p className="mt-2 text-sm text-ink-soft">{sub}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </>
  );
}
