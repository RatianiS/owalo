"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { focusRing } from "./styles";

type Tab = {
  href: string;
  label: string;
  /** The tab is on show at its own address only — not at the ones under it, which are other tabs'. */
  exact?: boolean;
  /** A count beside the name. */
  count?: number;
};

/**
 * The screens of one section of the panel, as a row of pills above the page — the look of the period row of
 * the overview. Three sections have them: the products, the stock and the money — its income, its expenses,
 * its salaries and its budget.
 */
function SectionTabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="mb-5 flex flex-wrap gap-2">
      {tabs.map(({ href, label: name, exact, count }) => {
        const current = pathname === href || (!exact && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            // Every page of the panel is a question to the far-away database: none is fetched ahead.
            prefetch={false}
            aria-current={current ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm whitespace-nowrap transition-colors",
              current ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
              focusRing,
            )}
          >
            {name}
            {count !== undefined && count > 0 && <CountMark on={current}>{count}</CountMark>}
          </Link>
        );
      })}
    </nav>
  );
}

/** A small round count beside a name: red on a quiet pill, white on the chosen one. */
export function CountMark({ on = false, children }: { on?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] leading-none font-bold tabular-nums",
        on ? "bg-white text-ink" : "bg-crimson text-white",
      )}
    >
      {children}
    </span>
  );
}

/** The products' screens. `news`: how many models have something new waiting for the shop's word. */
export function ProductTabs({ news }: { news: number }) {
  return (
    <SectionTabs
      label="პროდუქტების განყოფილებები"
      tabs={[
        { href: "/admin/products", label: "კატალოგი" },
        { href: "/admin/prices", label: "ფასები" },
        { href: "/admin/news", label: "Owala-ს სიახლეები", count: news },
      ]}
    />
  );
}

/** The stock's screens. */
export function StockTabs() {
  return (
    <SectionTabs
      label="მარაგის განყოფილებები"
      tabs={[
        { href: "/admin/stock", label: "ნაშთი", exact: true },
        { href: "/admin/stock/purchases", label: "შესყიდვები" },
      ]}
    />
  );
}

/** The money's screens. */
export function FinanceTabs() {
  return (
    <SectionTabs
      label="ფინანსების განყოფილებები"
      tabs={[
        { href: "/admin/finance", label: "შემოსავლები", exact: true },
        { href: "/admin/finance/expenses", label: "ხარჯები" },
        { href: "/admin/finance/salaries", label: "ხელფასები" },
        { href: "/admin/finance/budget", label: "ბიუჯეტი" },
      ]}
    />
  );
}
