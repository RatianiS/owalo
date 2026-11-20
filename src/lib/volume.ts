const ML_PER_US_FL_OZ = 29.5735;

/** US fluid ounces → millilitres, rounded the way Owala prints them (24oz → 710 ml). */
export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_US_FL_OZ);
}

/** The ounces in an option value such as "24oz", "40oz Tumbler" or "30oz FreeSip Sway". */
export function parseOz(value: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*oz\b/i.exec(value);
  return match ? Number(match[1]) : null;
}
