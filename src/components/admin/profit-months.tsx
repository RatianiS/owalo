import { formatMoney, formatMonth } from "@/lib/admin/format";
import type { FinanceMonth } from "@/lib/admin/types";
import { cn } from "@/lib/cn";

/**
 * The shop's months as sums: what the sales and the delivery brought, what the pieces sold had cost, what
 * was spent beside and paid in salaries, and what is left. Figures rather than bars: these are numbers to
 * check against a notebook, and a month can end below nothing, which no bar of a whole can show.
 */
export function ProfitMonths({ months }: { months: FinanceMonth[] }) {
  return (
    <ul className="divide-y divide-line">
      {months.map((month) => (
        <li key={month.month} className="py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="font-bold">{formatMonth(month.month)}</h3>
            <p className="text-sm">
              წმინდა მოგება{" "}
              <span className={cn("text-base font-bold tabular-nums", month.profitGel < 0 && "text-crimson")}>{formatMoney(month.profitGel)}</span>
            </p>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
            <Figure label="გაყიდვები" value={formatMoney(month.salesGel)} detail={`${month.orders} შეკვეთა`} />
            <Figure label="მიტანა" value={formatMoney(month.deliveryGel)} />
            <Figure label="თვითღირებულება" value={`− ${formatMoney(month.cogsGel)}`} detail={month.uncovered > 0 ? `${month.uncovered} ცალზე უცნობია` : undefined} warn={month.uncovered > 0} />
            <Figure label="ხარჯები" value={`− ${formatMoney(month.expensesGel)}`} />
            {/* Only where there is one: most months of a small shop have none, and an empty fifth figure would only break the row. */}
            {month.salariesGel > 0 && <Figure label="ხელფასები" value={`− ${formatMoney(month.salariesGel)}`} />}
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Figure({ label, value, detail, warn = false }: { label: string; value: string; detail?: string; warn?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate">{label}</dt>
      <dd className="font-bold tabular-nums">{value}</dd>
      {detail && <dd className={cn("text-xs", warn ? "text-amber-800" : "text-slate")}>{detail}</dd>}
    </div>
  );
}
