import { PageHeader } from "./shell/PageHeader";

export function LegalPage({ title, updated, children }: { tag?: string; title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back="/" title={title} sub={`Last updated ${updated}`} />
      <div className="card prose prose-neutral max-w-none p-6 prose-h2:text-lg prose-h2:font-extrabold prose-a:text-blue sm:p-8">{children}</div>
    </div>
  );
}
