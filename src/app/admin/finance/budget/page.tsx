import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpFromLine, Boxes, Landmark, Users } from "lucide-react";
import { LedgerManager } from "@/components/admin/ledger-manager";
import { SessionExpired } from "@/components/admin/nav";
import { Stat } from "@/components/admin/stat";
import { textLink } from "@/components/admin/styles";
import { FinanceTabs } from "@/components/admin/tabs";
import { Panel } from "@/components/admin/ui";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia, formatMoney } from "@/lib/admin/format";
import { budgetStats, listLedger } from "@/lib/admin/ledger";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "ბიუჯეტი" };

/**
 * The shop's budget: the money it has by its own books — everything that ever came in less everything that
 * went out —, each sum that makes it up, and what the owner took out of the shop and put into it. Always as
 * things stand now: a budget is what is there today, not what a month brought.
 */
export default async function BudgetPage() {
  if (!(await getSession())) return <SessionExpired />;
  // The sums and the entries are asked for side by side: one wait, not two.
  const [budget, entries] = await Promise.all([budgetStats(), listLedger(["withdrawal", "deposit"])]);

  /** The sums the budget is made of, in the order they are read: what came in, then what went out. */
  const parts: { sign: "+" | "−"; label: string; detail: string; amountGel: number; href?: string }[] = [
    { sign: "+", label: "შეტანილი თანხა", detail: "რაც ბიზნესში შენ ჩადე", amountGel: budget.depositedGel },
    { sign: "+", label: "მყიდველებისგან მიღებული", detail: "ყველა შეკვეთაზე გადახდილი, ავანსის ჩათვლით", amountGel: budget.receivedGel, href: "/admin/orders" },
    { sign: "−", label: "შესყიდვები", detail: "საქონელი და ჩამოტანის ხარჯები", amountGel: budget.purchasesGel, href: "/admin/stock/purchases" },
    { sign: "−", label: "ხარჯები", detail: "მარაგიდან ჩამოწერილი ზარალის გარეშე", amountGel: budget.expensesGel, href: "/admin/finance/expenses" },
    { sign: "−", label: "ხელფასები", detail: "რაც თანამშრომლებს გადაუხადე", amountGel: budget.salariesGel, href: "/admin/finance/salaries" },
    { sign: "−", label: "გატანილი თანხები", detail: "რაც ბიზნესიდან შენ გაიტანე", amountGel: budget.withdrawnGel },
  ];

  return (
    <>
      <FinanceTabs />
      <LedgerManager screen="budget" entries={entries} today={dayInGeorgia()}>
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat
            icon={Landmark}
            tone="bg-emerald-100 text-emerald-900"
            label="საერთო ბიუჯეტი"
            value={formatMoney(budget.budgetGel)}
            valueTone={budget.budgetGel < 0 ? "text-crimson" : undefined}
            detail="რამდენი ფული უნდა ჰქონდეს ბიზნესს დღეს"
          />
          <Stat
            icon={ArrowUpFromLine}
            tone="bg-rose-100 text-rose-900"
            label="გატანილი თანხები"
            value={formatMoney(budget.withdrawnGel)}
            detail={budget.depositedGel > 0 ? `შეტანილი ${formatMoney(budget.depositedGel)}` : "რაც ბიზნესიდან შენ გაიტანე"}
          />
          <Stat icon={Users} tone="bg-sky-100 text-sky-900" label="ხელფასები" value={formatMoney(budget.salariesGel)} detail="სულ გაცემული" />
          <Stat icon={Boxes} tone="bg-violet-100 text-violet-900" label="მარაგის ღირებულება" value={formatMoney(budget.stockGel)} detail="ბიუჯეტში არ ითვლება — ფულად გაყიდვისას იქცევა" />
        </dl>

        <Panel title="საიდან გამოდის ეს თანხა" note="ყველა დროის ჯამები, დღევანდელი მდგომარეობით">
          <ul className="divide-y divide-line">
            {parts.map((part) => (
              <li key={part.label} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                <span className="min-w-0">
                  {part.href ? (
                    <Link href={part.href} prefetch={false} className={textLink}>
                      {part.label}
                    </Link>
                  ) : (
                    <span className="font-bold">{part.label}</span>
                  )}
                  <span className="block text-xs text-slate">{part.detail}</span>
                </span>
                <span className="shrink-0 font-bold tabular-nums">
                  {part.sign} {formatMoney(part.amountGel)}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 pt-3 text-lg font-bold">
              <span>საერთო ბიუჯეტი</span>
              <span className={cn("tabular-nums", budget.budgetGel < 0 && "text-crimson")}>{formatMoney(budget.budgetGel)}</span>
            </li>
          </ul>

          <p className="mt-4 rounded-xl bg-fog px-4 py-3 text-sm text-slate">
            ბიუჯეტის გარდა: მარაგში დევს <span className="font-bold text-ink tabular-nums">{formatMoney(budget.stockGel)}</span> (თვითღირებულებით)
            {budget.owedGel > 0 && (
              <>
                , მყიდველებს კი გადასახდელი დარჩათ <span className="font-bold text-ink tabular-nums">{formatMoney(budget.owedGel)}</span>
              </>
            )}
            .
          </p>
          {budget.budgetGel < 0 && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              ბიუჯეტი უარყოფითია: ჩანაწერებით, ბიზნესმა იმაზე მეტი დახარჯა, ვიდრე შემოუვიდა. ჩვეულებრივ ეს ნიშნავს, რომ შესყიდვა საკუთარი
              ფულით გადაიხადე და ეს არსად წერია — ჩაწერე ის „თანხის შეტანით“ (მაგ. საწყისი კაპიტალი), და ბიუჯეტი რეალურს დაემთხვევა.
            </p>
          )}
        </Panel>
      </LedgerManager>
    </>
  );
}
