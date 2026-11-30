import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

export function LegalPage({ tag, title, updated, children }: { tag: string; title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="container-x max-w-3xl py-12">
        <p className="tag">{tag}</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight2">{title}</h1>
        <p className="meta mt-2">Last updated {updated}</p>
        <div className="prose prose-neutral mt-8 max-w-none dark:prose-invert prose-a:text-blue">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
