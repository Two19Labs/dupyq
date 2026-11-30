import Link from "next/link";
import type { ExamPaper, Unit } from "@/lib/types";
import { paperLabel } from "@/lib/utils";

const ramp = ["bg-hover", "bg-blue-100", "bg-blue-200", "bg-blue-300", "bg-blue-400", "bg-blue-500"];

/** Unit x paper grid in a blue ramp. `base` already carries a query string. */
export function Heatmap({ units, papers, counts, base }: {
  units: Unit[]; papers: ExamPaper[]; counts: Map<string, number>; base: string;
}) {
  if (!units.length || !papers.length) return null;
  const max = Math.max(1, ...counts.values());
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th />
            {papers.map((p) => (
              <th key={p.id} className="whitespace-nowrap px-1 pb-1 text-center text-[11px] font-semibold text-ink-soft">{paperLabel(p)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {units.map((u) => (
            <tr key={u.id}>
              <th className="whitespace-nowrap pr-3 text-left font-semibold">Unit {u.number}</th>
              {papers.map((p) => {
                const n = counts.get(`${u.id}:${p.id}`) ?? 0;
                const level = n === 0 ? 0 : Math.min(5, Math.ceil((n / max) * 5));
                return (
                  <td key={p.id} className="p-0">
                    <Link
                      href={`${base}${base.includes("?") ? "&" : "?"}unit=${u.number}&paper=${p.id}`}
                      title={`Unit ${u.number}, ${paperLabel(p)}: ${n} question${n === 1 ? "" : "s"}`}
                      className={`flex h-9 w-14 items-center justify-center rounded-md text-xs font-bold ${ramp[level]} ${level >= 4 ? "text-white" : "text-ink"}`}
                    >
                      {n || ""}
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
