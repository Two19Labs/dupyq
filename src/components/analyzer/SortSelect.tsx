"use client";

import { useRouter, useSearchParams } from "next/navigation";

export const SORTS = [
  { value: "newest", label: "Newest papers" },
  { value: "oldest", label: "Oldest papers" },
  { value: "marks", label: "Most marks" },
  { value: "unit", label: "Unit order" },
] as const;

export function SortSelect() {
  const router = useRouter();
  const sp = useSearchParams();
  const cur = sp.get("sort") ?? "newest";
  return (
    <label className="flex shrink-0 items-center gap-2 rounded-[10px] border border-line bg-card px-3 py-2 text-sm">
      <span className="text-ink-soft">Sort:</span>
      <select value={cur} className="bg-transparent font-semibold outline-none" aria-label="Sort"
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString());
          if (e.target.value === "newest") p.delete("sort"); else p.set("sort", e.target.value);
          p.delete("i");
          router.replace(`?${p.toString()}`, { scroll: false });
        }}>
        {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
    </label>
  );
}
