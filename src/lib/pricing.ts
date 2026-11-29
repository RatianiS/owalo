/**
 * Owala's regular price (USD) → Owala Space price (GEL).
 *
 * The price depends on the dollar price alone, never on the model: whatever
 * costs $34.99 at owalalife.com costs 215 ₾ here. Sale prices are ignored — the
 * catalogue keeps every colour's regular price (see `scripts/sync-owala.mjs`).
 *
 * This is the price a variant has until the shop sets another by hand in the
 * admin panel; a price set there, and a discount, are applied where the
 * catalogue is read from the database (`src/lib/catalog-docs.ts`).
 *
 * The table is the shop's own: nine prices it set by hand. They stand as written.
 */
export const PRICE_TABLE = [
  { usd: 12.99, gel: 89 },
  { usd: 19.99, gel: 129 },
  { usd: 24.99, gel: 155 },
  { usd: 26.99, gel: 169 },
  { usd: 29.99, gel: 185 },
  { usd: 34.99, gel: 215 },
  { usd: 39.99, gel: 249 },
  { usd: 44.99, gel: 269 },
  { usd: 54.99, gel: 329 },
] as const;

/**
 * The principle behind the table, for every price it does not reach: twice the
 * dollar price plus $7 for bringing the piece over, turned into lari.
 *
 * The rate is what the table's own nine prices come to under that principle
 * (least squares; it meets them within a few lari each) — not the bank's rate.
 */
const CARRIAGE_USD = 7;
const GEL_PER_USD = 2.79;

/**
 * Nearest whole price ending in 5 or 9 — the way every price in the table ends. Also what the admin panel
 * rounds to when prices are raised or lowered by a per cent (`src/lib/admin/price-math.ts`). Never below 5.
 */
export function roundToShelfPrice(gel: number): number {
  const decade = Math.floor(gel / 10) * 10;
  const candidates = [decade - 1, decade + 5, decade + 9, decade + 15].filter((candidate) => candidate > 0);
  return candidates.reduce((best, candidate) => (Math.abs(candidate - gel) < Math.abs(best - gel) ? candidate : best));
}

/**
 * A dollar price from the table gets its lari price as written. One between two
 * rows of the table ($27.99, $32.99, $49.99…) is placed on the straight line
 * between them. One below or above the table — a spare straw, a tote — is priced
 * by the principle. Either way the result is rounded to a price ending in 5 or 9.
 */
export function toGel(usd: number): number {
  const exact = PRICE_TABLE.find((row) => Math.abs(row.usd - usd) < 0.011);
  if (exact) return exact.gel;

  const above = PRICE_TABLE.findIndex((row) => row.usd > usd);
  if (above <= 0) return roundToShelfPrice((2 * usd + CARRIAGE_USD) * GEL_PER_USD);

  const from = PRICE_TABLE[above - 1];
  const to = PRICE_TABLE[above];
  const gel = from.gel + ((usd - from.usd) / (to.usd - from.usd)) * (to.gel - from.gel);
  return roundToShelfPrice(gel);
}

/** The discounts the shop gives, in per cent: anything from 1 to this. */
export const MAX_DISCOUNT_PERCENT = 90;

/** A price after a discount in per cent: a whole number of lari again, and never less than one. */
export function discounted(gel: number, percent: number): number {
  return Math.max(1, Math.round(gel * (1 - percent / 100)));
}

export function formatGel(gel: number): string {
  return `${gel} ₾`;
}
