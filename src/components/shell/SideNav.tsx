"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/browse", label: "Browse", icon: "grid" },
  { href: "/papers", label: "Paper repository", icon: "file" },
  { href: "/analyzer", label: "Analyzer", icon: "filter" },
  { href: "/dashboard", label: "My progress", icon: "chart" },
] as const;

const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  filter: <path d="M3 5h18M6 12h12M10 19h4" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      className={cn("h-[18px] w-[18px]", className)} aria-hidden>{ICONS[name]}</svg>
  );
}

function isActive(path: string, href: string) {
  if (href === "/") return path === "/";
  const top = path.split("/")[1] ?? "";
  const own = ["browse", "papers", "analyzer", "dashboard", "account", "privacy", "terms", "about", "no-access"];
  if (href === "/browse") return top === "browse" || top === "s" || top === "paper" || (!!top && !own.includes(top));
  return top === href.slice(1);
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
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href}
          className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", isActive(path, n.href) ? "text-blue" : "text-ink-soft")}>
          <Icon name={n.icon} />
          {n.label === "My progress" ? "Progress" : n.label === "Paper repository" ? "Papers" : n.label}
        </Link>
      ))}
    </nav>
  );
}
