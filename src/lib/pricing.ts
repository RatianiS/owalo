/**
 * Owala's regular price (USD) → Owala Space price (GEL).
 *
 * The shop prices like Next Direct Georgia (nextdirect.com/ge), which sells
 * Owala's bottles and cups in lari: whatever Next asks for a piece that costs
 * $34.99 at owalalife.com — 237 ₾ — the shop asks too. The price depends on the
 * dollar price alone, never on the model. Sale prices are ignored — the
 * catalogue keeps every colour's regular price (see `scripts/sync-owala.mjs`).
 *
 * This is the price a variant has until the shop sets another by hand in the
 * admin panel; a price set there, and a discount, are applied where the
 * catalogue is read from the database (`src/lib/catalog-docs.ts`).
 *
 * The table holds Next's own prices, as its site showed them on 2026-12-05,
 * and one price of the shop's. They stand as written.
 */
export const PRICE_TABLE = [
  { usd: 12.99, gel: 89 }, //  the shop's own: Next sells nothing this cheap
  { usd: 24.99, gel: 167 }, // Kids' FreeSip® 16oz (Next asks 173 ₾ for a SmoothSip® Slider 12oz: set by hand)
  { usd: 26.99, gel: 180 }, // FreeSip® Sway 18oz, FreeSip® Twist 18oz
  { usd: 29.99, gel: 205 }, // FreeSip® 24oz, FreeSip® Twist 24oz, SmoothSip® Slider 20oz
  { usd: 34.99, gel: 237 }, // FreeSip® 32oz, FreeSip® Sway 30oz, FreeSip® Tumbler 30oz
  { usd: 39.99, gel: 269 }, // FreeSip® 32oz and FreeSip® Sway 30oz in special colours
  { usd: 44.99, gel: 302 }, // FreeSip® Sway 40oz, FreeSip® Tumbler 40oz
] as const;

/**
 * Every other dollar price: what Next's prices come to per dollar (least squares
 * over the table's prices of Next's: 6.7499), to the whole lari.
 */
const NEXT_GEL_PER_USD = 6.75;

/**
 * A floor for what is cheap — a spare straw, a lid: twice the dollar price plus
 * $7 for bringing the piece over, at 2.79 lari a dollar, ending in 5 or 9. Next's
 * rate alone would sell a $1.99 straw for 13 ₾, less than its carriage. This was
 * the shop's own principle before it followed Next, so cheap things keep the
 * prices they had.
 */
const CARRIAGE_USD = 7;
const FLOOR_GEL_PER_USD = 2.79;

/**
 * Nearest whole price ending in 5 or 9 — the way the shop's own prices end. Also what the admin panel
 * rounds to when prices are raised or lowered by a per cent (`src/lib/admin/price-math.ts`). Never below 5.
 */
export function roundToShelfPrice(gel: number): number {
  const decade = Math.floor(gel / 10) * 10;
  const candidates = [decade - 1, decade + 5, decade + 9, decade + 15].filter((candidate) => candidate > 0);
  return candidates.reduce((best, candidate) => (Math.abs(candidate - gel) < Math.abs(best - gel) ? candidate : best));
}

/**
 * A dollar price from the table gets its lari price as written. Any other —
 * $27.99, $49.99, a $99.99 tote — is the dollar price times Next's rate, to the
 * whole lari, but never less than the floor for cheap things.
 */
export function toGel(usd: number): number {
  const exact = PRICE_TABLE.find((row) => Math.abs(row.usd - usd) < 0.011);
  if (exact) return exact.gel;

  const byNext = Math.round(usd * NEXT_GEL_PER_USD);
  const floor = roundToShelfPrice((2 * usd + CARRIAGE_USD) * FLOOR_GEL_PER_USD);
  return Math.max(byNext, floor);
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
