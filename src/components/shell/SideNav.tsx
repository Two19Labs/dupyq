"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/browse", label: "Browse", icon: "grid" },
  { href: "/analyzer", label: "Analyzer", icon: "filter" },
  { href: "/dashboard", label: "My progress", icon: "chart" },
] as const;

const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  filter: <path d="M3 5h18M6 12h12M10 19h4" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      className={cn("h-[18px] w-[18px]", className)} aria-hidden>{ICONS[name]}</svg>
  );
}

function isActive(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/browse") return path === "/browse" || /^\/(?!analyzer|dashboard|account|privacy|terms|about|paper|s\/)[^/]+/.test(path) || path.startsWith("/s/") || path.startsWith("/paper/");
  return path.startsWith(href);
}

/** Desktop sidebar links (OneStop style: plain text, grey pill when active). */
export function SideNav() {
  const path = usePathname();
  return (
    <nav className="mt-6 space-y-0.5">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href}
          className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-colors",
            isActive(path, n.href) ? "bg-hover font-semibold text-ink" : "text-ink-soft hover:bg-hover hover:text-ink")}>
          <Icon name={n.icon} className={isActive(path, n.href) ? "text-blue" : ""} />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

/** Phone bottom tab bar. */
export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href}
          className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", isActive(path, n.href) ? "text-blue" : "text-ink-soft")}>
          <Icon name={n.icon} />
          {n.label === "My progress" ? "Progress" : n.label}
        </Link>
      ))}
    </nav>
  );
}
