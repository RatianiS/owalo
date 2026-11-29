import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, CircleCheck, HandCoins, Plus, ShoppingBag, type LucideIcon } from "lucide-react";
import { SessionExpired } from "@/components/admin/nav";
import { Arrival, StatusBadge } from "@/components/admin/order-parts";
import { buttonClass, card, focusRing, textLink } from "@/components/admin/styles";
import { Empty, PageHeader, Panel, Thumb } from "@/components/admin/ui";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia, formatDay, formatMoney, formatMonth } from "@/lib/admin/format";
import { PERIODS, orderStats, type OrderStats, type Period } from "@/lib/admin/orders";
import { cn } from "@/lib/cn";

// The layout's title template is for the pages under it; the page that shares its address spells the title out.
export const metadata: Metadata = { title: { absolute: "მიმოხილვა — ადმინ პანელი · Owala Space" } };

/** The stretches of time the figures can be asked about, widest first. */
const PERIOD_LABELS: Record<Period, string> = { all: "სულ", year: "წელს", quarter: "ბოლო 3 თვე", month: "ამ თვეში" };
const PERIOD_ORDER: Period[] = ["all", "year", "quarter", "month"];

/**
 * The shop's sales at a glance. The figures are all of one slice of time, chosen in the row above them:
 * what was sold, how much of it is paid and how much is owed — in sum, month by month, and by product.
 * Under them, whatever the slice: what is on its way, and what came in last.
 *
 * Cancelled orders count for nothing here but their own number.
 */
export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const asked = (await searchParams).period;
  const period = PERIODS.find((known) => known === asked) ?? "all";
  const today = dayInGeorgia();
  const { summary, months, products, arrivals, recent } = await orderStats(period, today);

  const paidShare = summary.totalGel > 0 ? Math.round((summary.paidGel / summary.totalGel) * 100) : null;
  const busiestMonth = Math.max(...months.map((month) => month.totalGel), 0);
  const bestSeller = Math.max(...products.map((product) => product.quantity), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="მიმოხილვა" text={`გაყიდვები ერთი შეხედვით · დღეს ${formatDay(today)}`}>
        <Link href="/admin/orders/new" prefetch={false} className={buttonClass("primary")}>
          <Plus aria-hidden className="size-4" />
          შეკვეთის ჩაწერა
        </Link>
      </PageHeader>

      {/* One row for the one choice everything down to the product list follows. */}
      <nav aria-label="პერიოდი" className="flex flex-wrap gap-2">
        {PERIOD_ORDER.map((entry) => (
          <Link
            key={entry}
            href={entry === "all" ? "/admin" : `/admin?period=${entry}`}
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

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          icon={ShoppingBag}
          tone="bg-sky-100 text-sky-900"
          label="გაყიდვების ჯამი"
          value={formatMoney(summary.totalGel)}
          detail={`${summary.orders} შეკვეთა · ${summary.items} ცალი`}
        />
        <Stat
          icon={Banknote}
          tone="bg-emerald-100 text-emerald-900"
          label="მიღებული თანხა"
          value={formatMoney(summary.paidGel)}
          detail={paidShare === null ? "ჯერ გაყიდვა არ არის" : `ჯამის ${paidShare}%`}
        />
        <Stat
          icon={HandCoins}
          tone="bg-amber-100 text-amber-900"
          label="დარჩენილი გადასახდელი"
          value={formatMoney(summary.remainingGel)}
          detail="რაც მყიდველებს ჯერ არ გადაუხდიათ"
        />
        <Stat
          icon={CircleCheck}
          tone="bg-violet-100 text-violet-900"
          label="დასრულებული გაყიდვები"
          value={formatMoney(summary.soldGel)}
          detail={[
            `${summary.sold} გაიყიდა`,
            `${summary.open} პროცესშია`,
            summary.delayed > 0 && `${summary.delayed} შეფერხებით`,
            summary.cancelled > 0 && `${summary.cancelled} გაუქმდა`,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="თვეების მიხედვით" note={months.length > 0 ? <Legend /> : undefined}>
          {months.length === 0 ? (
            <Empty>ამ პერიოდში გაყიდვა არ არის ჩაწერილი.</Empty>
          ) : (
            <ul className="space-y-4">
              {months.map((month) => (
                <li key={month.month}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-bold">{formatMonth(month.month)}</span>
                    <span className="font-bold tabular-nums">{formatMoney(month.totalGel)}</span>
                  </div>
                  <SplitBar paid={month.paidGel} owed={month.remainingGel} total={month.totalGel} longest={busiestMonth} label={formatMonth(month.month)} />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-slate tabular-nums">
                    <span>
                      {month.orders} შეკვეთა · {month.items} ცალი
                    </span>
                    <span>
                      მიღებული {formatMoney(month.paidGel)} · დარჩენილი {formatMoney(month.remainingGel)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="რომელი პროდუქტი რამდენი გაიყიდა" note={products.length > 0 ? "ცალობით, მეტიდან ნაკლებისკენ" : undefined}>
          {products.length === 0 ? (
            <Empty>აქ გამოჩნდება, რომელი მოდელი რამდენი გაიყიდა.</Empty>
          ) : (
            <ol className="space-y-4">
              {products.map((product) => (
                <li key={product.handle}>
                  <details className="group">
                    <summary className={cn("flex cursor-pointer list-none items-center gap-3 rounded-lg [&::-webkit-details-marker]:hidden", focusRing)}>
                      <Thumb path={product.image} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="font-bold text-pretty group-open:underline">{product.title}</span>
                          <span className="shrink-0 tabular-nums">
                            <span className="font-bold">{product.quantity} ც.</span>
                            <span className="ml-2 text-xs text-slate">{formatMoney(product.revenueGel)}</span>
                          </span>
                        </span>
                        <RankBar value={product.quantity} longest={bestSeller} label={`${product.title}: ${product.quantity} ცალი`} />
                      </span>
                    </summary>
                    <ul className="mt-2 ml-[52px] space-y-1 border-l border-line pl-3 text-sm">
                      {product.variants.map((variant) => (
                        <li key={`${variant.sku}:${variant.label}`} className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 text-slate">
                            {variant.label || "—"} <span className="text-xs">· {variant.sku}</span>
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {variant.quantity} ც. <span className="ml-1 text-xs text-slate">{formatMoney(variant.revenueGel)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ol>
          )}
          {products.length > 0 && <p className="mt-4 text-xs text-slate">დააჭირე მოდელს, რომ ნახო ფერებისა და ზომების მიხედვით.</p>}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="მოსალოდნელი ჩამოსვლები" note="ღია შეკვეთები, უახლოესი ვადით">
          {arrivals.length === 0 ? (
            <Empty>ღია შეკვეთა ჩამოსვლის ვადით არ არის.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {arrivals.map((order) => (
                <OrderRow key={order.id} order={order}>
                  <Arrival order={order} today={today} />
                </OrderRow>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="ბოლო შეკვეთები"
          note={
            <Link href="/admin/orders" prefetch={false} className={textLink}>
              ყველა შეკვეთა
            </Link>
          }
        >
          {recent.length === 0 ? (
            <Empty>ჯერ არცერთი შეკვეთა არ არის ჩაწერილი.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((order) => (
                <OrderRow key={order.id} order={order}>
                  <span className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">{formatMoney(order.totalGel)}</span>
                    <StatusBadge status={order.status} />
                  </span>
                </OrderRow>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

type StatProps = {
  icon: LucideIcon;
  /** The two colours of the icon's disc. They are decoration: the label says what the number is. */
  tone: string;
  label: string;
  value: string;
  detail: string;
};

/** One headline number: what it is, the number, and a line that puts it in proportion. */
function Stat({ icon: Icon, tone, label, value, detail }: StatProps) {
  return (
    <div className={cn(card, "p-4 sm:p-5")}>
      <span className={cn("grid size-9 place-items-center rounded-full", tone)}>
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <dt className="mt-3 text-sm text-slate">{label}</dt>
      {/* The digits keep their own widths: a number this large looks loose in columns' figures. */}
      <dd className="mt-0.5 text-2xl leading-tight font-bold sm:text-[28px]">{value}</dd>
      <dd className="mt-1 text-xs text-slate">{detail}</dd>
    </div>
  );
}

/** Says which shade of the months' bars is which. */
function Legend() {
  return (
    <span className="flex items-center gap-3 text-xs text-slate">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full bg-chart" />
        მიღებული
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full bg-chart-soft" />
        დარჩენილი
      </span>
    </span>
  );
}

type SplitBarProps = {
  paid: number;
  owed: number;
  total: number;
  /** The largest total among the rows: the bar that fills the row's width. */
  longest: number;
  label: string;
};

/**
 * A month as a thin bar: as long as the month's sales are large among the months shown, and split into
 * what is paid and what is still owed — one hue, the owed part a lighter step of it. The figures stand
 * beside it as text, so the bar itself carries none.
 */
function SplitBar({ paid, owed, total, longest, label }: SplitBarProps) {
  const parts = Math.max(paid + owed, 0);
  if (total <= 0 || longest <= 0 || parts <= 0) return <div className="my-1.5 h-2" />;
  return (
    <div
      role="img"
      aria-label={`${label}: მიღებული ${formatMoney(paid)}, დარჩენილი ${formatMoney(owed)}`}
      title={`მიღებული ${formatMoney(paid)} · დარჩენილი ${formatMoney(owed)}`}
      // The white gap between the two parts is what tells them apart where their shades would not.
      className="my-1.5 flex h-2 min-w-2 gap-0.5"
      style={{ width: `${Math.max((total / longest) * 100, 2)}%` }}
    >
      {paid > 0 && <span className="rounded-full bg-chart" style={{ flexGrow: paid, flexBasis: 0 }} />}
      {owed > 0 && <span className="rounded-full bg-chart-soft" style={{ flexGrow: owed, flexBasis: 0 }} />}
    </div>
  );
}

/** A product's pieces as a bar among the others: square where it starts, round where it ends, one colour for all. */
function RankBar({ value, longest, label }: { value: number; longest: number; label: string }) {
  if (longest <= 0) return null;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="mt-1.5 block h-2 min-w-1 rounded-r-sm bg-chart"
      style={{ width: `${Math.max((value / longest) * 100, 1)}%` }}
    />
  );
}

/** An order as one line of a short list: whose it is and what it holds, and — as `children` — what the list is about. */
function OrderRow({ order, children }: { order: OrderStats["recent"][number]; children: React.ReactNode }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <Link
        href={`/admin/orders/${order.id}`}
        prefetch={false}
        className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg", focusRing)}
      >
        {/* Takes what the row has left and cuts its second line short there; under 10rem it gets a row of its own. */}
        <span className="min-w-0 flex-[1_1_10rem]">
          <span className="font-bold">{order.customerName}</span>
          <span className="ml-2 text-xs text-slate tabular-nums">
            {order.number} · {formatDay(order.orderedAt)}
          </span>
          <span className="block truncate text-xs text-slate">
            {order.items.map((item) => `${item.title}${item.label ? ` ${item.label}` : ""}${item.quantity > 1 ? ` × ${item.quantity}` : ""}`).join(", ")}
          </span>
        </span>
        {children}
      </Link>
    </li>
  );
}
