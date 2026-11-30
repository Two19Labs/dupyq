"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Item = { slug: string; name: string; where: string };
const KEY = "pw-recent";

function read(): Item[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]") as Item[]; } catch { return []; }
}

/** Drop this on a subject page to remember it (per browser, no account needed). */
export function TrackRecent(item: Item) {
  useEffect(() => {
    try {
      const next = [item, ...read().filter((x) => x.slug !== item.slug)].slice(0, 6);
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch { /* private mode: ignore */ }
  }, [item]);
  return null;
}

/** "Recently viewed" strip on Home. Renders nothing until there is history. */
export function RecentSubjects() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => setItems(read()), []);
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-lg font-extrabold tracking-tight2">Pick up where you left off</h2>
        <span className="text-sm text-ink-soft">recently viewed on this device</span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {items.map((s) => (
          <Link key={s.slug} href={`/s/${s.slug}`} className="card card-hover w-60 shrink-0 p-4">
            <p className="truncate text-xs text-ink-soft">{s.where}</p>
            <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug">{s.name}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
