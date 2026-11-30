"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Search inside question text. Updates the URL after a short pause. */
export function SearchBox() {
  const router = useRouter();
  const sp = useSearchParams();
  const [v, setV] = useState(sp.get("search") ?? "");

  useEffect(() => {
    const t = setTimeout(() => {
      const cur = sp.get("search") ?? "";
      if (v.trim() === cur) return;
      const p = new URLSearchParams(sp.toString());
      if (v.trim()) p.set("search", v.trim()); else p.delete("search");
      p.delete("i");
      router.replace(`?${p.toString()}`, { scroll: false });
    }, 350);
    return () => clearTimeout(t);
  }, [v, sp, router]);

  return (
    <label className="flex w-full items-center gap-2.5 rounded-[10px] border border-line bg-card px-3.5 py-2.5 focus-within:border-blue">
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Search inside questions, e.g. Taylor, SWOT, regression"
        className="w-full bg-transparent text-sm outline-none placeholder:text-ink-faint" aria-label="Search questions" />
    </label>
  );
}
