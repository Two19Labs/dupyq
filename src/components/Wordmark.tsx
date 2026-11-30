import Link from "next/link";
import { cn } from "@/lib/utils";

/** Paperwise logo: a blue page mark + the name, in the OneStop logo style. */
export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 text-[19px] font-extrabold tracking-tight2 text-ink", className)}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="2" width="16" height="20" rx="4" fill="#0f3ffe" />
        <path d="M7 8h8M7 12h8M7 16h5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="19" cy="18" r="3.2" fill="#fff" stroke="#0f3ffe" strokeWidth="1.8" />
      </svg>
      <span>Paper<span className="text-blue">wise</span></span>
    </Link>
  );
}

/** Kept for older imports. */
export const Wordmark = Logo;
