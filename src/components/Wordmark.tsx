import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Official PaperWise logo (redrawn as vector from public/brand/paperwise-logo.png).
 * Mark: blue page with a folded top-right corner and two white bars.
 * Wordmark: "Paper" in ink + "Wise" in blue, Archivo Black, slightly expanded.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 198 213" className={className} aria-hidden>
      <path
        d="M45 0H124Q130 0 134 4L194 64Q198 68 198 74V168A45 45 0 0 1 153 213H45A45 45 0 0 1 0 168V45A45 45 0 0 1 45 0Z"
        fill="#0f3ffe"
      />
      <path d="M126 26V74H174Z" fill="#fff" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
      <rect x="39" y="105" width="121" height="25" rx="12.5" fill="#fff" />
      <rect x="39" y="151" width="121" height="25" rx="12.5" fill="#fff" />
    </svg>
  );
}

/** Wordmark text only, for places that already show the mark. */
export function LogoType({ className }: { className?: string }) {
  return (
    <span className={cn("font-black leading-none tracking-[-0.03em] text-ink [font-stretch:104%]", className)}>
      Paper<span className="text-blue">Wise</span>
    </span>
  );
}

const SIZES = {
  sm: { mark: "h-[22px] w-auto", text: "text-[17px]", gap: "gap-1.5" },
  md: { mark: "h-[27px] w-auto", text: "text-[21px]", gap: "gap-[7px]" },
  lg: { mark: "h-[40px] w-auto", text: "text-[31px]", gap: "gap-2.5" },
};

/** Horizontal lockup: mark + wordmark. Links home by default; pass href={null} for a plain logo. */
export function Logo({ className, href = "/", size = "md" }: { className?: string; href?: string | null; size?: keyof typeof SIZES }) {
  const s = SIZES[size];
  const inner = (
    <>
      <LogoMark className={s.mark} />
      <LogoType className={s.text} />
    </>
  );
  const cls = cn("inline-flex shrink-0 items-center", s.gap, className);
  if (href === null) return <span className={cls} aria-label="PaperWise">{inner}</span>;
  return <Link href={href} className={cls} aria-label="PaperWise home">{inner}</Link>;
}

/** Kept for older imports. */
export const Wordmark = Logo;
