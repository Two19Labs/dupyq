"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Keyboard shortcuts for the practice view: A/D or arrows move, P practiced, B bookmark, S solution. */
export function KeyNav({ prevHref, nextHref }: { prevHref?: string; nextHref?: string }) {
  const router = useRouter();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if ((k === "arrowleft" || k === "a") && prevHref) { e.preventDefault(); router.push(prevHref, { scroll: false }); }
      else if ((k === "arrowright" || k === "d") && nextHref) { e.preventDefault(); router.push(nextHref, { scroll: false }); }
      else if (k === "p") document.querySelector<HTMLButtonElement>('[data-mark="practiced"]')?.click();
      else if (k === "b") document.querySelector<HTMLButtonElement>('[data-mark="bookmark"]')?.click();
      else if (k === "s") {
        const d = document.querySelector<HTMLDetailsElement>("details[data-solution]");
        if (d) d.open = !d.open;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prevHref, nextHref, router]);
  return null;
}
