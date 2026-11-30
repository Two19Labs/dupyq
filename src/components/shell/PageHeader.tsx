import Link from "next/link";

/** OneStop page header: optional back arrow, bold title, one grey line, and actions on the right. */
export function PageHeader({ title, sub, back, crumbs, actions }: {
  title: React.ReactNode; sub?: React.ReactNode; back?: string;
  crumbs?: { label: string; href?: string }[]; actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      {crumbs && crumbs.length > 0 && (
        <nav className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-ink-faint">/</span>}
              {c.href ? <Link href={c.href} className="hover:text-ink">{c.label}</Link> : <span className="font-semibold text-ink">{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {back && (
            <Link href={back} aria-label="Back" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-card text-ink hover:border-ink-faint">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight2 sm:text-2xl">{title}</h1>
            {sub && <p className="mt-1 text-sm text-ink-soft">{sub}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Section title row: "Top competitions (686) See all →" */
export function SectionTitle({ title, count, href, linkLabel = "See all", note }: {
  title: string; count?: number; href?: string; linkLabel?: string; note?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="text-lg font-extrabold tracking-tight2">{title}</h2>
      {count != null && <span className="rounded-pill bg-blue px-2 py-0.5 text-[11px] font-bold text-white">{count}</span>}
      {href && <Link href={href} className="text-sm font-semibold text-blue hover:underline">{linkLabel} →</Link>}
      {note && <span className="text-sm text-ink-soft">{note}</span>}
    </div>
  );
}
