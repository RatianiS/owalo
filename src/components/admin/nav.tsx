"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Boxes, ChartNoAxesColumn, ClipboardList, LogOut, Package, Settings, Wallet, type LucideIcon } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { focusRing } from "./styles";

/**
 * The panel's sections. Three of them are more than one screen — the products with their prices and what
 * is new at Owala, the stock with its purchases, the money with its expenses, salaries and budget — and show
 * their screens as tabs of their own (`tabs.tsx`); `under` names the addresses that belong to a section
 * beside its own.
 */
const sections: { href: string; label: string; icon: LucideIcon; under?: string[] }[] = [
  { href: "/admin", label: "მიმოხილვა", icon: ChartNoAxesColumn },
  { href: "/admin/orders", label: "შეკვეთები", icon: ClipboardList },
  { href: "/admin/products", label: "პროდუქტები", icon: Package, under: ["/admin/prices", "/admin/news"] },
  { href: "/admin/stock", label: "მარაგი", icon: Boxes },
  { href: "/admin/finance", label: "ფინანსები", icon: Wallet },
  { href: "/admin/settings", label: "პარამეტრები", icon: Settings },
];

/** Whether an address is the given one or lies under it. */
const within = (href: string, pathname: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Whether a section is the one on show: the overview only at its own address, the others at everything under theirs. */
const isCurrent = (section: (typeof sections)[number], pathname: string) =>
  section.href === "/admin" ? pathname === section.href : [section.href, ...(section.under ?? [])].some((href) => within(href, pathname));

type AdminNavProps = {
  /**
   * "bar": beside the name, from `xl` up — below that the header's one row has no room for it. "chips": a
   * row of its own that scrolls sideways, as the shop's phone header has.
   */
  look: "bar" | "chips";
  /** What stands beside the products' name: how many models have something new waiting. Drawn by the server. */
  news?: ReactNode;
};

/** The panel's sections. */
export function AdminNav({ look, news }: AdminNavProps) {
  const pathname = usePathname();
  const row = useRef<HTMLUListElement>(null);
  const chips = look === "chips";

  // The row of chips can be wider than a phone: bring the chip of the page on show into the middle of it.
  useEffect(() => {
    const list = row.current;
    const chip = list?.querySelector<HTMLElement>("[aria-current]");
    if (chips && list && chip) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2 });
  }, [pathname, chips]);

  return (
    <nav aria-label="ადმინ პანელის განყოფილებები" className={chips ? "xl:hidden" : "hidden xl:block"}>
      <ul
        ref={row}
        className={
          chips
            ? "relative flex h-12 gap-2 overflow-x-auto px-4 pt-1 pb-2 [scrollbar-width:none] md:px-8 [&::-webkit-scrollbar]:hidden"
            : "flex items-center gap-1"
        }
      >
        {sections.map((section) => {
          const { href, label, icon: Icon } = section;
          const current = isCurrent(section, pathname);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                // Every page of the panel is drawn from the database when it is asked for; fetching one ahead
                // would only be a question the far-away database answers for nothing.
                prefetch={false}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm whitespace-nowrap transition-colors",
                  // One look or the other, never both: two backgrounds on one link would be a toss-up.
                  current ? "bg-ink font-bold text-white" : chips ? "bg-mist text-ink" : "text-ink hover:bg-haze",
                  focusRing,
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
                {href === "/admin/products" && news}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function LogoutButton() {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await logout();
        } finally {
          // A full load: nothing of the panel stays in the browser's memory after signing out.
          window.location.assign("/admin");
        }
      }}
      className={cn(
        "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-sm text-ink transition-colors hover:bg-haze disabled:opacity-50",
        focusRing,
      )}
    >
      <LogOut aria-hidden className="size-4" />
      <span className="max-sm:sr-only">გასვლა</span>
    </button>
  );
}

/**
 * What an admin page draws when it is asked for without a session. If the panel is on the screen — the
 * session ran out in an open tab — the page is loaded again, and the layout then draws the sign-in form.
 */
export function SessionExpired() {
  useEffect(() => {
    if (document.querySelector("[data-admin-shell]")) window.location.reload();
  }, []);
  return null;
}
