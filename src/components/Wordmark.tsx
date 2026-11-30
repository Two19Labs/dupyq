import Link from "next/link";
import { cn } from "@/lib/utils";

/** "Paperwise." with the Two19 blue square full stop. */
export function Wordmark({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-baseline text-lg font-bold tracking-tight2 text-ink", className)}>
      Paperwise<span className="ml-[2px] inline-block h-[0.28em] w-[0.28em] bg-blue" aria-hidden />
    </Link>
  );
}
