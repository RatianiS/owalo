import "server-only";
import type { Document, WithId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { ORDERS, type StoredOrder } from "@/lib/orders";
import { EXPENSE_CATEGORIES, lotKey, roundMoney, type ExpenseCategory } from "@/lib/stock";
import { OPEN_STATUSES, expensesOf, ownedStock, readStock } from "@/lib/stock-db";
import { expenseAmount } from "./expenses";
import { dayInGeorgia, monthOf } from "./format";
import { ledgerOf } from "./ledger";
import { inRange, rangeOf, type Span } from "./period";
import type { FinanceMonth, FinanceStats, SaleRow } from "./types";

// The shop's money, put together from everything the panel keeps: what the sales brought, what the pieces
// sold had cost, what was spent beside, what its people were paid — and so what is left.
//
// When a sale counts: on the day its order became "sold". By then the piece is handed over, its cost is
// known and, as a rule, all of the money is in. An order that is still open counts for nothing yet; what
// the open orders will bring, and what is already paid of it, is told apart.
//
// What counts as cost: the pieces an order took from the shop's stock, at the full cost of their lots —
// carriage, duty and VAT of the purchase included. Those costs are therefore no "expenses": they reach the
// profit when the piece is sold, and until then they are what the stock is worth. The expenses are what the
// shop writes down by hand, each on its own day; so are the salaries, which are kept apart from them.
//
// What is no cost: money the owner takes out of the shop or puts into it (`src/lib/ledger.ts`). It is
// counted here for the stretch of time asked about, and leaves the profit as it was.
//
// A sold piece that no purchase stands behind has no cost here, and the profit is too high by it: such
// pieces are counted, so that the screens can say so.

type SoldOrder = Pick<WithId<StoredOrder>, "_id" | "number" | "customer" | "totalGel" | "deliveryGel" | "totalItems" | "items"> & { when: Date };

/** The newest sales the income screen lists; the sums are over all of them. */
const SALES_SHOWN = 500;

export async function financeStats(span: Span, today: string): Promise<FinanceStats> {
  const when = inRange(rangeOf(span, today));
  const db = await getDb();
  const orders = db.collection<StoredOrder>(ORDERS);
  const inSpan: Document[] = when ? [{ $match: { when } }] : [];

  const [sold, expenses, moves, stock, [open]] = await Promise.all([
    orders
      .aggregate<SoldOrder>([
        { $match: { status: "sold" } },
        // An order sold before the panel kept the day of it counts on the day it was made.
        { $set: { when: { $ifNull: ["$completedAt", { $ifNull: ["$orderedAt", "$createdAt"] }] } } },
        ...inSpan,
        { $sort: { when: -1, seq: -1 } },
        { $project: { number: 1, when: 1, "customer.name": 1, totalGel: 1, deliveryGel: 1, totalItems: 1, "items.stock": 1 } },
      ])
      .toArray(),
    expensesOf(db)
      .find(when ? { date: when } : {})
      .toArray(),
    ledgerOf(db)
      .find(when ? { date: when } : {}, { projection: { kind: 1, date: 1, amountGel: 1 } })
      .toArray(),
    readStock(db),
    orders
      .aggregate<{ orders: number; total: number; paid: number }>([
        { $match: { status: { $in: OPEN_STATUSES } } },
        { $group: { _id: null, orders: { $sum: 1 }, total: { $sum: "$totalGel" }, paid: { $sum: { $ifNull: ["$paidGel", 0] } } } },
      ])
      .toArray(),
  ]);
  const { lots, uses } = stock;

  const months = new Map<string, FinanceMonth>();
  const monthOfDay = (day: string) => {
    const month = monthOf(day);
    const entry = months.get(month) ?? { month, orders: 0, salesGel: 0, deliveryGel: 0, cogsGel: 0, expensesGel: 0, salariesGel: 0, profitGel: 0, uncovered: 0 };
    months.set(month, entry);
    return entry;
  };

  const summary = {
    orders: 0,
    pieces: 0,
    salesGel: 0,
    deliveryGel: 0,
    incomeGel: 0,
    cogsGel: 0,
    expensesGel: 0,
    salariesGel: 0,
    profitGel: 0,
    withdrawnGel: 0,
    depositedGel: 0,
    uncovered: 0,
    uncoveredOrders: 0,
  };
  const sales: SaleRow[] = [];
  for (const order of sold) {
    const deliveryGel = order.deliveryGel ?? 0;
    const itemsGel = roundMoney(order.totalGel - deliveryGel);
    let covered = 0;
    let cost = 0;
    for (const item of order.items) {
      for (const take of item.stock ?? []) {
        const lot = lots.get(lotKey(take.purchaseId, take.lineId));
        if (!lot) continue;
        covered += take.quantity;
        cost += take.quantity * lot.unitCostGel;
      }
    }
    const costGel = roundMoney(cost);
    const uncovered = Math.max(0, order.totalItems - covered);
    const day = dayInGeorgia(order.when);

    const month = monthOfDay(day);
    month.orders += 1;
    month.salesGel += itemsGel;
    month.deliveryGel += deliveryGel;
    month.cogsGel += costGel;
    month.uncovered += uncovered;

    summary.orders += 1;
    summary.pieces += order.totalItems;
    summary.salesGel += itemsGel;
    summary.deliveryGel += deliveryGel;
    summary.cogsGel += costGel;
    summary.uncovered += uncovered;
    if (uncovered > 0) summary.uncoveredOrders += 1;

    if (sales.length < SALES_SHOWN) {
      sales.push({
        id: order._id.toHexString(),
        number: order.number,
        day,
        customerName: order.customer.name,
        itemsGel,
        deliveryGel,
        pieces: order.totalItems,
        covered,
        costGel,
        profitGel: roundMoney(order.totalGel - costGel),
      });
    }
  }

  const spent = new Map<ExpenseCategory, { amountGel: number; count: number }>();
  for (const expense of expenses) {
    const amountGel = expenseAmount(expense, lots);
    monthOfDay(dayInGeorgia(expense.date)).expensesGel += amountGel;
    summary.expensesGel += amountGel;
    const entry = spent.get(expense.category) ?? { amountGel: 0, count: 0 };
    entry.amountGel += amountGel;
    entry.count += 1;
    spent.set(expense.category, entry);
  }

  // A salary is a cost of the month it was paid in. What the owner took out or put in is none.
  for (const move of moves) {
    if (move.kind === "salary") {
      monthOfDay(dayInGeorgia(move.date)).salariesGel += move.amountGel;
      summary.salariesGel += move.amountGel;
    } else if (move.kind === "withdrawal") summary.withdrawnGel += move.amountGel;
    else summary.depositedGel += move.amountGel;
  }

  for (const month of months.values()) {
    month.salesGel = roundMoney(month.salesGel);
    month.deliveryGel = roundMoney(month.deliveryGel);
    month.cogsGel = roundMoney(month.cogsGel);
    month.expensesGel = roundMoney(month.expensesGel);
    month.salariesGel = roundMoney(month.salariesGel);
    month.profitGel = roundMoney(month.salesGel + month.deliveryGel - month.cogsGel - month.expensesGel - month.salariesGel);
  }
  summary.salesGel = roundMoney(summary.salesGel);
  summary.deliveryGel = roundMoney(summary.deliveryGel);
  summary.incomeGel = roundMoney(summary.salesGel + summary.deliveryGel);
  summary.cogsGel = roundMoney(summary.cogsGel);
  summary.expensesGel = roundMoney(summary.expensesGel);
  summary.salariesGel = roundMoney(summary.salariesGel);
  summary.profitGel = roundMoney(summary.incomeGel - summary.cogsGel - summary.expensesGel - summary.salariesGel);
  summary.withdrawnGel = roundMoney(summary.withdrawnGel);
  summary.depositedGel = roundMoney(summary.depositedGel);

  return {
    summary,
    months: [...months.values()].sort((a, b) => b.month.localeCompare(a.month)),
    expenses: EXPENSE_CATEGORIES.flatMap((category) => {
      const entry = spent.get(category);
      return entry ? [{ category, amountGel: roundMoney(entry.amountGel), count: entry.count }] : [];
    }).sort((a, b) => b.amountGel - a.amountGel),
    sales,
    // What the stock is worth now: every piece the shop still owns — on the shelf, spoken for, on its way — at its cost.
    stock: ownedStock(lots.values(), uses),
    open: { orders: open?.orders ?? 0, totalGel: roundMoney(open?.total ?? 0), paidGel: roundMoney(open?.paid ?? 0) },
  };
}
