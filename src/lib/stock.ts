// The arithmetic of the shop's own stock: what a piece really cost once it stood on the shelf. Pure — no
// database, no server — so the purchase form in the browser works its figures out with the very functions
// the server stores them with (`src/lib/admin/purchases.ts`).
//
// A purchase is bought in dollars and brought over at a cost: carriage, the declaration, customs duty, VAT,
// whatever else. Each of those costs is spread over the lines of the purchase — by their value or by their
// number of pieces, as the cost itself says — and a line's goods plus its shares, divided by its pieces, is
// the full cost of one piece. All money is lari, rounded to the tetri.

/** What bringing a purchase over can cost beside the goods themselves. */
export const COST_KINDS = ["transport", "declaration", "customs", "vat", "other"] as const;
export type CostKind = (typeof COST_KINDS)[number];

/**
 * How a cost is spread over the lines: in proportion to what their goods are worth, or the same for every
 * piece. Duty and VAT are charged on value; so, near enough, is carriage — a cheap spare straw is a light one
 * too. A piece's equal share is for a load of bottles alone.
 */
export const COST_BASES = ["value", "quantity"] as const;
export type CostBasis = (typeof COST_BASES)[number];

export const CURRENCIES = ["GEL", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

/**
 * What the shop spends beside its purchases, written down by hand: the unforeseen, advertising, a loss — a
 * bottle damaged or gone missing, which takes a piece out of the stock as well —, what a courier is paid,
 * and anything else. (Carriage, duty and VAT of a purchase are no expenses of this kind: they are part of
 * what its pieces cost.)
 */
export const EXPENSE_CATEGORIES = ["unexpected", "ads", "loss", "delivery", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** Money to the tetri. */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

const toTetri = (gel: number) => Math.round(gel * 100);

/** What names a lot — one line of one purchase — wherever lots are counted. */
export function lotKey(purchaseId: string | { toString(): string }, lineId: string): string {
  return `${purchaseId}:${lineId}`;
}

export type CostedLine = {
  /** What the line's goods cost: pieces × the dollar price × the rate. */
  goodsGel: number;
  /** Its share of the purchase's other costs. */
  sharedGel: number;
  /** Goods and share together. */
  costGel: number;
  /** The full cost of one piece. */
  unitCostGel: number;
};

export type Costed = {
  lines: CostedLine[];
  /** Each cost in lari, in the order given. */
  costs: number[];
  goodsUsd: number;
  goodsGel: number;
  costsGel: number;
  totalGel: number;
  pieces: number;
};

/**
 * Splits `amount` (in tetri) among the weights so that the parts add up to it exactly: every part is rounded
 * down, and the tetri left over go, one each, to the parts that lost the most by it.
 */
function split(amount: number, weights: number[]): number[] {
  const whole = weights.reduce((sum, weight) => sum + weight, 0);
  if (whole <= 0 || amount === 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (amount * weight) / whole);
  const parts = exact.map(Math.floor);
  let left = amount - parts.reduce((sum, part) => sum + part, 0);
  const byLoss = exact.map((value, index) => ({ index, loss: value - parts[index] })).sort((a, b) => b.loss - a.loss || a.index - b.index);
  for (let at = 0; left > 0 && at < byLoss.length; at++, left--) parts[byLoss[at].index] += 1;
  return parts;
}

/**
 * What every line of a purchase comes to. A cost in dollars is turned into lari at the purchase's own rate.
 * A cost to be spread by value over goods that are worth nothing is spread by the piece instead.
 */
export function landedCosts(
  lines: { quantity: number; unitUsd: number }[],
  costs: { amount: number; currency: Currency; basis: CostBasis }[],
  usdRate: number,
): Costed {
  const goods = lines.map((line) => toTetri(line.quantity * line.unitUsd * usdRate));
  const pieces = lines.map((line) => line.quantity);
  const worth = goods.reduce((sum, value) => sum + value, 0);
  const amounts = costs.map((cost) => toTetri(cost.currency === "USD" ? cost.amount * usdRate : cost.amount));

  const shared = lines.map(() => 0);
  costs.forEach((cost, at) => {
    const parts = split(amounts[at], cost.basis === "value" && worth > 0 ? goods : pieces);
    parts.forEach((part, index) => (shared[index] += part));
  });

  const costed = lines.map((line, index) => {
    const cost = goods[index] + shared[index];
    return {
      goodsGel: goods[index] / 100,
      sharedGel: shared[index] / 100,
      costGel: cost / 100,
      unitCostGel: line.quantity > 0 ? Math.round(cost / line.quantity) / 100 : 0,
    };
  });
  const costsTotal = shared.reduce((sum, value) => sum + value, 0);
  return {
    lines: costed,
    costs: amounts.map((amount) => amount / 100),
    goodsUsd: roundMoney(lines.reduce((sum, line) => sum + line.quantity * line.unitUsd, 0)),
    goodsGel: worth / 100,
    costsGel: costsTotal / 100,
    totalGel: (worth + costsTotal) / 100,
    pieces: pieces.reduce((sum, count) => sum + count, 0),
  };
}

/** What is earned on a piece, and that as a share of the price it is sold for — the margin, in per cent. */
export function margin(sellGel: number, costGel: number): { profitGel: number; percent: number | null } {
  const profitGel = roundMoney(sellGel - costGel);
  return { profitGel, percent: sellGel > 0 ? Math.round((profitGel / sellGel) * 1000) / 10 : null };
}
