import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, ClipboardList, ShoppingBag, Truck } from "lucide-react";
import { SessionExpired } from "@/components/admin/nav";
import { PeriodNav } from "@/components/admin/period-nav";
import { Stat } from "@/components/admin/stat";
import { focusRing, textLink } from "@/components/admin/styles";
import { FinanceTabs } from "@/components/admin/tabs";
import { Empty, PageHeader, Panel } from "@/components/admin/ui";
import { getSession } from "@/lib/admin/auth";
import { financeStats } from "@/lib/admin/finance";
import { dayInGeorgia, formatDay, formatMoney, formatMonth, formatPercent } from "@/lib/admin/format";
import { PERIODS } from "@/lib/admin/orders";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "შემოსავლები" };

/**
 * Where the shop's money came from over a stretch of time: from what it sold, and from bringing it to the
 * buyer's door — in sum, month by month, and sale by sale. A sale counts on the day its order became "sold";
 * what the open orders will bring is told apart.
 */
export default async function IncomePage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const asked = (await searchParams).period;
  const period = PERIODS.find((known) => known === asked) ?? "all";
  const { summary, months, sales, open } = await financeStats(period, dayInGeorgia());

  const share = (part: number) => (summary.incomeGel > 0 ? `შემოსავლის ${formatPercent((part / summary.incomeGel) * 100)}` : "ჯერ გაყიდვა არ არის");
  const earning = months.filter((month) => month.orders > 0);

  return (
    <>
      <FinanceTabs />
      <div className="space-y-6">
        <PageHeader title="შემოსავლები" text="საიდან შემოვიდა თანხა: გაყიდვებიდან და მიტანის სერვისიდან. გაყიდვა ითვლება იმ დღით, როცა შეკვეთა გახდა „გაიყიდა“." />
        <PeriodNav href="/admin/finance" period={period} />

        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat
            icon={Banknote}
            tone="bg-emerald-100 text-emerald-900"
            label="შემოსავალი სულ"
            value={formatMoney(summary.incomeGel)}
            detail={`${summary.orders} გაყიდვა · ${summary.pieces} ცალი`}
          />
          <Stat icon={ShoppingBag} tone="bg-sky-100 text-sky-900" label="გაყიდვებიდან" value={formatMoney(summary.salesGel)} detail={share(summary.salesGel)} />
          <Stat icon={Truck} tone="bg-violet-100 text-violet-900" label="მიტანის სერვისიდან" value={formatMoney(summary.deliveryGel)} detail={share(summary.deliveryGel)} />
          <Stat
            icon={ClipboardList}
            tone="bg-amber-100 text-amber-900"
            label="ღია შეკვეთები"
            value={formatMoney(open.totalGel)}
            detail={open.orders > 0 ? `${open.orders} შეკვეთა · ავანსად მიღებული ${formatMoney(open.paidGel)}` : "ღია შეკვეთა არ არის"}
          />
        </dl>

        <Panel title="თვეების მიხედვით">
          {earning.length === 0 ? (
            <Empty>ამ პერიოდში დასრულებული გაყიდვა არ არის.</Empty>
          ) : (
            // A table the phone can scroll sideways within its card; its first column stays readable either way.
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[30rem] text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-slate">
                    <th scope="col" className="py-2 pr-3 font-normal">
                      თვე
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-normal">
                      გაყიდვები
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-normal">
                      მიტანა
                    </th>
                    <th scope="col" className="py-2 pl-3 text-right font-normal">
                      სულ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {earning.map((month) => (
                    <tr key={month.month}>
                      <th scope="row" className="py-2.5 pr-3 text-left font-bold">
                        {formatMonth(month.month)}
                        <span className="block text-xs font-normal text-slate">{month.orders} გაყიდვა</span>
                      </th>
                      <td className="px-3 py-2.5 text-right">{formatMoney(month.salesGel)}</td>
                      <td className="px-3 py-2.5 text-right">{formatMoney(month.deliveryGel)}</td>
                      <td className="py-2.5 pl-3 text-right font-bold">{formatMoney(month.salesGel + month.deliveryGel)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line font-bold">
                    <th scope="row" className="py-2.5 pr-3 text-left">
                      სულ
                    </th>
                    <td className="px-3 py-2.5 text-right">{formatMoney(summary.salesGel)}</td>
                    <td className="px-3 py-2.5 text-right">{formatMoney(summary.deliveryGel)}</td>
                    <td className="py-2.5 pl-3 text-right">{formatMoney(summary.incomeGel)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Panel>

        <Panel
          title="გაყიდვები"
          note={
            <>
              მოგება და ხარჯები —{" "}
              <Link href={period === "all" ? "/admin" : `/admin?period=${period}`} prefetch={false} className={textLink}>
                მიმოხილვაში
              </Link>
            </>
          }
        >
          {sales.length === 0 ? (
            <Empty>აქ გამოჩნდება ყოველი დასრულებული გაყიდვა: რა შემოიტანა პროდუქტმა და რა — მიტანამ.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {sales.map((sale) => (
                <li key={sale.id} className="py-3 first:pt-0 last:pb-0">
                  <Link href={`/admin/orders/${sale.id}`} prefetch={false} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg", focusRing)}>
                    <span className="min-w-0 flex-[1_1_10rem]">
                      <span className="font-bold">{sale.customerName}</span>
                      <span className="ml-2 text-xs text-slate tabular-nums">
                        {sale.number} · {formatDay(sale.day)} · {sale.pieces} ც.
                      </span>
                      <span className="block text-xs text-slate tabular-nums">
                        {sale.covered === 0
                          ? "თვითღირებულება უცნობია"
                          : sale.covered < sale.pieces
                            ? `თვითღირებულება ${formatMoney(sale.costGel)} (${sale.covered} / ${sale.pieces} ცალზე)`
                            : `თვითღირებულება ${formatMoney(sale.costGel)} · მოგება ${formatMoney(sale.profitGel)}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="font-bold">{formatMoney(sale.itemsGel + sale.deliveryGel)}</span>
                      {sale.deliveryGel > 0 && <span className="block text-xs text-slate">აქედან მიტანა {formatMoney(sale.deliveryGel)}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
