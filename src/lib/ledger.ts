// The shop's money that is neither a sale, a purchase nor an expense: what it pays its people, what its owner
// takes out of it, and what the owner puts in. Pure — no database, no server — so the screens in the browser
// name the three kinds with the very list the server checks them against (`src/lib/admin/ledger.ts`).

/**
 * - "salary": what a person is paid for their work. A cost of the shop: it comes off the profit of the month
 *   it was paid in, and off the money the shop has.
 * - "withdrawal": what the owner takes out for themselves. No cost — the profit stays what it was —, but the
 *   money is gone from the shop.
 * - "deposit": what the owner puts in — the money the shop started with, a top-up before a large purchase.
 *   No income, but money the shop has.
 */
export const LEDGER_KINDS = ["salary", "withdrawal", "deposit"] as const;
export type LedgerKind = (typeof LEDGER_KINDS)[number];

/** Everything that has ever moved the shop's money, each as one sum in lari. */
export type BudgetParts = {
  /** Put in by the owner. */
  depositedGel: number;
  /** Paid by the buyers so far, on every order that was not cancelled — advances on open orders included. */
  receivedGel: number;
  /** What the purchases cost in full: the goods and bringing them over. */
  purchasesGel: number;
  /** The expenses that were paid in money. A piece written off the stock is none: its money left with its purchase. */
  expensesGel: number;
  salariesGel: number;
  withdrawnGel: number;
};

/**
 * What the shop has in hand by its own books: everything that came in less everything that went out. Money
 * tied up in stock is not part of it — a bottle on the shelf was paid for and is not sold yet.
 */
export function budgetOf(parts: BudgetParts): number {
  const tetri =
    Math.round(parts.depositedGel * 100) +
    Math.round(parts.receivedGel * 100) -
    Math.round(parts.purchasesGel * 100) -
    Math.round(parts.expensesGel * 100) -
    Math.round(parts.salariesGel * 100) -
    Math.round(parts.withdrawnGel * 100);
  return tetri / 100;
}
