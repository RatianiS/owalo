/**
 * Owala's regular price (USD) → Owala Space price (GEL).
 *
 * The price depends on the dollar price alone, never on the model: whatever
 * costs $34.99 at owalalife.com costs 215 ₾ here. Sale prices are ignored — the
 * catalogue keeps every colour's regular price (see `scripts/sync-owala.mjs`).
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

/** Nearest whole price ending in 5 or 9 — the way every price in the table ends. */
function roundToShelfPrice(gel: number): number {
  const decade = Math.floor(gel / 10) * 10;
  const candidates = [decade - 1, decade + 5, decade + 9, decade + 15];
  return candidates.reduce((best, candidate) => (Math.abs(candidate - gel) < Math.abs(best - gel) ? candidate : best));
}

/**
 * A dollar price from the table gets its lari price as written. A price the
 * table doesn't list ($27.99, $32.99, $49.99…) is placed on the straight line
 * between its two neighbours and rounded to a price ending in 5 or 9.
 */
export function toGel(usd: number): number {
  const exact = PRICE_TABLE.find((row) => Math.abs(row.usd - usd) < 0.011);
  if (exact) return exact.gel;

  // The two rows around the price; beyond either end of the table, its outermost two.
  const above = PRICE_TABLE.findIndex((row) => row.usd > usd);
  const upper = above === -1 ? PRICE_TABLE.length - 1 : Math.max(above, 1);
  const from = PRICE_TABLE[upper - 1];
  const to = PRICE_TABLE[upper];
  const gel = from.gel + ((usd - from.usd) / (to.usd - from.usd)) * (to.gel - from.gel);
  return roundToShelfPrice(gel);
}

export function formatGel(gel: number): string {
  return `${gel} ₾`;
}
