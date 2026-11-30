"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toggleMark } from "@/app/actions";
import type { Mark } from "@/lib/types";
import { cn } from "@/lib/utils";

const LABELS: { mark: Mark; label: string; on: string }[] = [
  { mark: "practiced", label: "Practiced", on: "✓ Practiced" },
  { mark: "doubt", label: "Doubt", on: "? Doubt" },
  { mark: "bookmark", label: "Bookmark", on: "★ Bookmarked" },
];

export function MarkButtons({ questionId, initial, loggedIn, onChange }: { questionId: string; initial: Mark[]; loggedIn: boolean; onChange?: (marks: Mark[]) => void }) {
  const [marks, setMarks] = useState<Set<Mark>>(new Set(initial));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!loggedIn) {
    return (
      <Link href="/login" className="text-xs font-semibold text-blue hover:underline">
        Log in to mark practiced, doubt or bookmark →
      </Link>
    );
  }

  function flip(mark: Mark) {
    const on = !marks.has(mark);
    const next = new Set(marks);
    if (on) next.add(mark); else next.delete(mark);
    setMarks(next);
    onChange?.([...next]);
    setError(null);
    start(async () => {
      const res = await toggleMark(questionId, mark, on);
      if (!res.ok) {
        setMarks(new Set(marks));
        onChange?.([...marks]);
        setError("Couldn't save. Try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {LABELS.map(({ mark, label, on }) => (
        <button key={mark} type="button" data-mark={mark} onClick={() => flip(mark)} disabled={pending}
          className={cn("chip", marks.has(mark) && (mark === "doubt" ? "border-amber-300 bg-amber-50 text-amber-700 hover:border-amber-400 hover:text-amber-700" : "chip-on"))}>
          {marks.has(mark) ? on : label}
        </button>
      ))}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
