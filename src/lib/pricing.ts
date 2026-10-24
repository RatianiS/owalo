/**
 * Amazon price (USD) → Owala Space price (GEL).
 *
 * Every colour gets the tier closest to its regular Amazon price, so printed
 * designs that cost more on Amazon automatically land in a higher tier
 * (e.g. a $34.99 print in 24oz costs 205 ₾ instead of 185 ₾).
 */
export const PRICE_TIERS = [
  { usd: 24, gel: 149 },
  { usd: 29, gel: 185 },
  { usd: 35, gel: 205 },
  { usd: 40, gel: 249 },
] as const;

export function toGel(usd: number): number {
  let best: (typeof PRICE_TIERS)[number] = PRICE_TIERS[0];
  for (const tier of PRICE_TIERS) {
    if (Math.abs(tier.usd - usd) < Math.abs(best.usd - usd)) best = tier;
  }
  return best.gel;
}

export function formatGel(gel: number): string {
  return `${gel} ₾`;
}
