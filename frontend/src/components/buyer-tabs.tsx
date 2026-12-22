"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth";

const tabs: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/app", label: "My plan", icon: "home", match: (p) => p === "/app" || p.startsWith("/app/assessment/") },
  { href: "/app/documents", label: "Papers", icon: "doc", match: (p) => p.startsWith("/app/documents") },
  { href: "/mortgages", label: "Loans", icon: "bank", match: (p) => p.startsWith("/mortgages") },
  { href: "/learn", label: "Learn", icon: "book", match: (p) => p.startsWith("/learn") || p.startsWith("/calculator") },
];

/** Phone-style tabs for signed-in buyers. Hidden during the full-screen check. */
export function BuyerTabs() {
  const pathname = usePathname() || "";
  const { user } = useAuth();
  if (user?.role !== "CUSTOMER" || pathname === "/app/assessment") return null;
  if (!tabs.some((t) => t.match(pathname)) && !pathname.startsWith("/app")) return null;
  return (
    <>
    {/* Keeps the last bit of each page clear of the fixed tabs. */}
    <div aria-hidden="true" className="h-20 md:hidden" />
    <nav aria-label="Buyer" className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--line)] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((t) => {
          const on = t.match(pathname);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${on ? "text-leaf" : "text-muted"}`}>
                <span className={`flex h-8 w-12 items-center justify-center rounded-full ${on ? "bg-leaf/10" : ""}`}>
                  <Icon name={t.icon} size={22} strokeWidth={on ? 2.2 : 1.8} />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </>
  );
}
