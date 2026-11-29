import Link from "next/link";
import type { Period } from "@/lib/admin/orders";
import { cn } from "@/lib/cn";
import { focusRing } from "./styles";

/** The stretches of time the figures can be asked about, widest first. */
const PERIOD_LABELS: Record<Period, string> = { all: "სულ", year: "წელს", quarter: "ბოლო 3 თვე", month: "ამ თვეში" };
const PERIOD_ORDER: Period[] = ["all", "year", "quarter", "month"];

/**
 * One row for the one choice all the figures of a page follow: the stretch of time. The choice is part of
 * the address (`?period=…`), so the server draws the page for it; "all" is the address without it.
 */
export function PeriodNav({ href, period }: { href: string; period: Period }) {
  return (
    <nav aria-label="პერიოდი" className="flex flex-wrap gap-2">
      {PERIOD_ORDER.map((entry) => (
        <Link
          key={entry}
          href={entry === "all" ? href : `${href}?period=${entry}`}
          prefetch={false}
          aria-current={entry === period ? "true" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full px-4 text-sm whitespace-nowrap transition-colors",
            entry === period ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
            focusRing,
          )}
        >
          {PERIOD_LABELS[entry]}
        </Link>
      ))}
    </nav>
  );
}
