"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { CalendarRange } from "lucide-react";
import { daysLabel, spanQuery, type Period, type Span } from "@/lib/admin/period";
import { cn } from "@/lib/cn";
import { focusRing, inputSmallClass, textLink } from "./styles";
import { Button } from "./ui";

/** The named stretches of time the figures can be asked about, widest first. */
const PERIOD_LABELS: Record<Period, string> = { all: "სულ", year: "წელს", quarter: "ბოლო 3 თვე", month: "ამ თვეში" };
const PERIOD_ORDER: Period[] = ["all", "year", "quarter", "month"];

const pill = "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm whitespace-nowrap transition-colors";
const pillLook = (on: boolean) => (on ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze");

/**
 * One row for the one choice all the figures of a page follow: the stretch of time. The choice is part of
 * the address (`?period=…`, or `?from=…&to=…` for days picked by hand), so the server draws the page for it;
 * "all" is the address without it.
 *
 * The last pill opens two date fields: from which day to which — both count, and either may stay empty.
 * A page gives the row its span as `key` too, so that the fields start anew whenever the choice changes.
 */
export function PeriodNav({ href, span }: { href: string; span: Span }) {
  const router = useRouter();
  const byHand = span.kind === "days";
  const [open, setOpen] = useState(byHand);
  const [from, setFrom] = useState(byHand ? (span.from ?? "") : "");
  const [to, setTo] = useState(byHand ? (span.to ?? "") : "");
  const [loading, startLoading] = useTransition();
  const fields = useId();

  const show = () => {
    // Given the wrong way round, the two days are turned about rather than turned down.
    const [first, last] = from && to && from > to ? [to, from] : [from, to];
    startLoading(() => router.push(`${href}${spanQuery({ kind: "days", from: first || null, to: last || null })}`));
  };

  return (
    <div className="space-y-3">
      <nav aria-label="პერიოდი" className="flex flex-wrap gap-2">
        {PERIOD_ORDER.map((entry) => {
          const current = !byHand && entry === span.period;
          return (
            <Link
              key={entry}
              href={`${href}${spanQuery({ kind: "period", period: entry })}`}
              prefetch={false}
              aria-current={current ? "true" : undefined}
              className={cn(pill, pillLook(current), focusRing)}
            >
              {PERIOD_LABELS[entry]}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={fields}
          aria-current={byHand ? "true" : undefined}
          onClick={() => setOpen(!open)}
          className={cn(pill, "cursor-pointer", pillLook(byHand), focusRing)}
        >
          <CalendarRange aria-hidden className="size-4" />
          {byHand ? daysLabel(span.from, span.to) : "თარიღებით"}
        </button>
      </nav>

      {open && (
        <form
          id={fields}
          className="flex flex-wrap items-end gap-x-3 gap-y-2 rounded-2xl border border-line bg-white p-3 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault();
            show();
          }}
        >
          <label className="block w-40">
            <span className="mb-1 block text-xs text-slate">დან</span>
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={inputSmallClass} />
          </label>
          <label className="block w-40">
            <span className="mb-1 block text-xs text-slate">მდე</span>
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className={inputSmallClass} />
          </label>
          {/* As tall as the fields beside it. */}
          <div className="flex h-10 items-center gap-3">
            <Button type="submit" look="primary" size="sm" disabled={loading || (!from && !to)}>
              {loading ? "იტვირთება…" : "ჩვენება"}
            </Button>
            {byHand && (
              <Link href={href} prefetch={false} className={cn(textLink, "text-sm")}>
                გასუფთავება
              </Link>
            )}
          </div>
          <p className="w-full text-xs text-slate">ორივე დღე ითვლება. ერთ-ერთი ველი შეგიძლია ცარიელი დატოვო: მხოლოდ „დან“ — იმ დღიდან დღემდე, მხოლოდ „მდე“ — იმ დღის ჩათვლით ყველაფერი.</p>
        </form>
      )}
    </div>
  );
}
