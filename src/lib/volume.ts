const ML_PER_US_FL_OZ = 29.5735;
const OZ_PER_US_CUP = 8;

/** US fluid ounces → millilitres, rounded the way Owala prints them (24oz → 710 ml). */
export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_US_FL_OZ);
}

/**
 * The ounces in an option value such as "24oz", "40oz Tumbler" or "30oz FreeSip Sway" —
 * or in one given in US cups, as a pet bowl's is ("3 cups" → 24).
 */
export function parseOz(value: string): number | null {
  const ounces = /(\d+(?:\.\d+)?)\s*oz\b/i.exec(value);
  if (ounces) return Number(ounces[1]);
  const cups = /(\d+(?:\.\d+)?)\s*cups?\b/i.exec(value);
  return cups ? Number(cups[1]) * OZ_PER_US_CUP : null;
}
