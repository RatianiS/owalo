"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Boxes, ClipboardList, Coins, Plane, Plus, Search, ShoppingCart } from "lucide-react";
import { formatDay, formatMoney } from "@/lib/admin/format";
import type { StockLevel, StockMove, StockTotals, WaitingLine } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { Stat } from "./stat";
import { buttonClass, card, focusRing, inputClass, textLink } from "./styles";
import { Empty, PageHeader, Panel, Thumb } from "./ui";

/** The ways to narrow the list down, in the order of their chips. */
const FILTERS = [
  { id: "all", label: "ყველა", test: () => true },
  { id: "free", label: "მარაგშია", test: (level: StockLevel) => level.free > 0 },
  { id: "reserved", label: "ელოდება შეკვეთას", test: (level: StockLevel) => level.reserved > 0 },
  { id: "coming", label: "გზაშია", test: (level: StockLevel) => level.coming > 0 },
  { id: "short", label: "შესაძენია", test: (level: StockLevel) => level.short > 0 },
  { id: "out", label: "ამოიწურა", test: (level: StockLevel) => level.purchased > 0 && level.free + level.reserved + level.coming === 0 },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

/** What a movement of the journal is, in words, and its colours. */
const MOVES: Record<StockMove["kind"], { label: string; tone: string }> = {
  arrived: { label: "შემოვიდა", tone: "text-emerald-800" },
  coming: { label: "გზაშია", tone: "text-sky-800" },
  reserved: { label: "ელოდება შეკვეთას", tone: "text-amber-800" },
  sold: { label: "გაიყიდა", tone: "text-ink" },
  lost: { label: "ზარალი", tone: "text-rose-800" },
};

type StockManagerProps = {
  levels: StockLevel[];
  totals: StockTotals;
  /** The lines of open orders that still lack pieces, oldest order first. */
  waiting: WaitingLine[];
};

/**
 * The stock screen: what the shop has of every variant it ever bought — free on the shelf, spoken for by an
 * open order, on its way, sold, lost — and what the pieces it still owns cost. Above the list: what the open
 * orders still lack. A variant opens into its journal: what came in and what went out, when and why.
 */
export function StockManager({ levels, totals, waiting }: StockManagerProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(({ id, test }) => [id, levels.filter(test).length])) as Record<FilterId, number>, [levels]);
  const active = counts[filter] > 0 ? filter : "all";
  const test = FILTERS.find(({ id }) => id === active)?.test ?? FILTERS[0].test;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = levels.filter((level) => test(level) && words.every((word) => level.search.includes(word)));

  // What is to be bought, by variant: how many pieces, and which orders wait for them.
  const toBuy = useMemo(() => {
    const byVariant = new Map<string, { line: WaitingLine; short: number; orders: WaitingLine[] }>();
    for (const line of waiting) {
      const entry = byVariant.get(line.variantId) ?? { line, short: 0, orders: [] };
      entry.short += line.short;
      entry.orders.push(line);
      byVariant.set(line.variantId, entry);
    }
    return [...byVariant.values()];
  }, [waiting]);

  return (
    <div className="space-y-6">
      <PageHeader title="მარაგი" text="რაც შეიძინე: რა დევს თავისუფლად, რა ელოდება შეკვეთას, რა არის გზაში და რა გაიყიდა.">
        <Link href="/admin/stock/purchases/new" prefetch={false} className={buttonClass("primary")}>
          <Plus aria-hidden className="size-4" />
          შესყიდვის ჩაწერა
        </Link>
      </PageHeader>

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={Boxes} tone="bg-emerald-100 text-emerald-900" label="თავისუფალი მარაგი" value={`${totals.free} ც.`} detail="დევს და არავის ეკუთვნის" />
        <Stat icon={ClipboardList} tone="bg-amber-100 text-amber-900" label="ელოდება შეკვეთას" value={`${totals.reserved} ც.`} detail="დევს, მაგრამ ღია შეკვეთისაა" />
        <Stat icon={Plane} tone="bg-sky-100 text-sky-900" label="გზაშია" value={`${totals.coming} ც.`} detail={totals.comingGel > 0 ? `ღირებულება ${formatMoney(totals.comingGel)}` : "ჩამოსვლამდე მარაგად არ ითვლება"} />
        <Stat
          icon={Coins}
          tone="bg-violet-100 text-violet-900"
          label="მარაგის ღირებულება"
          value={formatMoney(totals.valueGel)}
          detail={`თვითღირებულებით · გაიყიდა ${totals.sold} ც.${totals.lost > 0 ? ` · ზარალი ${totals.lost} ც.` : ""}`}
        />
      </dl>

      {toBuy.length > 0 && (
        <Panel title="შესაძენია" note={`ღია შეკვეთებს აკლია ${totals.short} ცალი`}>
          <ul className="divide-y divide-line">
            {toBuy.map(({ line, short, orders }) => (
              <li key={line.variantId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Thumb path={line.image} size={44} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-bold">{line.title}</span>
                  {line.label && <span className="text-slate"> · {line.label}</span>}
                  <span className="block text-xs text-slate">
                    {orders.map((order, at) => (
                      <span key={order.key}>
                        {at > 0 && ", "}
                        <Link href={`/admin/orders/${order.orderId}`} prefetch={false} className={cn("rounded-sm font-bold underline underline-offset-2", focusRing)}>
                          {order.number}
                        </Link>{" "}
                        {order.customerName}
                        {orders.length > 1 && ` (${order.short})`}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="shrink-0 font-bold tabular-nums">{short} ც.</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="max-w-prose text-sm text-slate">
              თუ რომელიმე უკვე გაქვს მარაგში, გახსენი შეკვეთა და სტრიქონზე დააჭირე „მარაგიდან“. დანარჩენისთვის ჩაწერე შესყიდვა — ცალები
              პირდაპირ ამ შეკვეთებს მიებმება.
            </p>
            <Link href="/admin/stock/purchases/new?fill=orders" prefetch={false} className={buttonClass("outline")}>
              <ShoppingCart aria-hidden className="size-4" />
              შესყიდვა ამ სიიდან
            </Link>
          </div>
        </Panel>
      )}

      {levels.length === 0 ? (
        <Empty>
          მარაგი ჯერ ცარიელია. ჩაწერე პირველი შესყიდვა — რაც უკვე გიდევს, ისიც შესყიდვად იწერება —, და აქ გამოჩნდება, რა გაქვს და რა
          ღირს.
        </Empty>
      ) : (
        <div className="space-y-3">
          <label className="relative block">
            <span className="sr-only">ძიება მარაგში</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="მოძებნე სახელით, ფერით ან კოდით"
              enterKeyHint="search"
              className={cn(inputClass, "pl-12")}
            />
          </label>
          <div role="group" aria-label="ფილტრი" className="flex flex-wrap gap-2">
            {FILTERS.filter(({ id }) => id === "all" || counts[id] > 0).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === active}
                onClick={() => setFilter(id)}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm whitespace-nowrap transition-colors",
                  id === active ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
                  focusRing,
                )}
              >
                {label}
                <span className={cn("tabular-nums", id === active ? "text-white/70" : "text-slate")}>{counts[id]}</span>
              </button>
            ))}
          </div>

          {found.length === 0 ? (
            <Empty>ამ პირობებით ვერაფერი მოიძებნა.</Empty>
          ) : (
            <ul className="space-y-2">
              {found.map((level) => (
                <li key={level.variantId} className={card}>
                  <details className="group">
                    <summary className={cn("flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl p-3 sm:p-4 [&::-webkit-details-marker]:hidden", focusRing)}>
                      <Thumb path={level.image} size={52} className={cn(level.free + level.reserved + level.coming === 0 && "opacity-50")} />
                      <span className="min-w-40 flex-1">
                        <span className="font-bold text-pretty group-open:underline">{level.title}</span>
                        {level.label && <span className="text-slate"> · {level.label}</span>}
                        <span className="block text-xs text-slate tabular-nums">
                          {level.sku}
                          {level.purchased > 0 && <> · შეძენილია {level.purchased}</>}
                          {level.valueGel > 0 && <> · ღირებულება {formatMoney(level.valueGel)}</>}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        <Count label="თავისუფალი" value={level.free} tone="bg-emerald-100 text-emerald-900" />
                        <Count label="ელოდება" value={level.reserved} tone="bg-amber-100 text-amber-900" />
                        <Count label="გზაშია" value={level.coming} tone="bg-sky-100 text-sky-900" />
                        <Count label="გაიყიდა" value={level.sold} tone="bg-haze text-ink" />
                        <Count label="ზარალი" value={level.lost} tone="bg-rose-100 text-rose-900" />
                        <Count label="შესაძენია" value={level.short} tone="bg-violet-100 text-violet-900" />
                      </span>
                    </summary>
                    <div className="border-t border-line px-3 py-3 sm:px-4">
                      {level.moves.length === 0 ? (
                        <p className="text-sm text-slate">ეს ფერი ჯერ არ შეგიძენია: მას მხოლოდ ღია შეკვეთა ელოდება.</p>
                      ) : (
                        <>
                          <h3 className="mb-2 text-sm font-bold">მოძრაობა</h3>
                          <ul className="space-y-1.5 text-sm">
                            {level.moves.map((move, index) => (
                              <li key={index} className="flex flex-wrap items-baseline gap-x-3">
                                <span className="w-24 shrink-0 text-xs text-slate tabular-nums">{formatDay(move.day)}</span>
                                <span className={cn("w-9 shrink-0 text-right font-bold tabular-nums", MOVES[move.kind].tone)}>
                                  {move.quantity > 0 ? `+${move.quantity}` : `−${-move.quantity}`}
                                </span>
                                <span className="min-w-0 flex-1">
                                  {MOVES[move.kind].label}
                                  {" · "}
                                  {move.href ? (
                                    <Link href={move.href} prefetch={false} className={textLink}>
                                      {move.text}
                                    </Link>
                                  ) : (
                                    move.text
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** One of a variant's counts as a small mark; a count of nothing is not shown. */
function Count({ label, value, tone }: { label: string; value: number; tone: string }) {
  if (value === 0) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-4 whitespace-nowrap", tone)}>
      {label} <span className="font-bold tabular-nums">{value}</span>
    </span>
  );
}
