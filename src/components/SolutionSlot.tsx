import { Markdown } from "./Markdown";

/** Room for solutions: shows a toggle when a published solution exists, otherwise a quiet placeholder. */
export function SolutionSlot({ solution }: { solution?: string | null }) {
  if (!solution) {
    return (
      <div className="rounded-xl border border-dashed border-line px-4 py-3 text-center text-xs text-ink-soft">
        Solutions are coming soon.
      </div>
    );
  }
  return (
    <details className="group rounded-xl border border-line" data-solution>
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 px-4 py-3 text-sm font-semibold hover:text-blue">
        <span className="group-open:hidden">Show solution</span>
        <span className="hidden group-open:inline">Hide solution</span>
        <span className="font-mono text-[10px] text-ink-soft">S</span>
      </summary>
      <div className="border-t border-line px-5 py-4">
        <Markdown className="text-[15px]">{solution}</Markdown>
      </div>
    </details>
  );
}
