import { GEORGIA_UTC_OFFSET_HOURS, addDays, formatDay, isDay } from "./format";

// The stretch of time a page's figures are asked about, as the page's address names it: one of the named
// stretches (`?period=month`), or days picked by hand (`?from=2026-11-01&to=2026-11-15` — both days count,
// and either end may be left open). Nothing here asks the database or needs the server: the row of buttons
// in the browser builds the very addresses the server reads.

/** The named stretches of time the figures can be asked about. */
export const PERIODS = ["month", "quarter", "year", "all"] as const;
export type Period = (typeof PERIODS)[number];

/** A stretch of time: a named one, or days picked by hand — "YYYY-MM-DD", both included; null: open on that side. */
export type Span = { kind: "period"; period: Period } | { kind: "days"; from: string | null; to: string | null };

/** What an address can say about the span; whatever else it holds is somebody else's. */
export type SpanParams = { period?: string | string[]; from?: string | string[]; to?: string | string[] };

/** The days a span may be picked from: far enough either way for a shop, and nothing a date cannot hold. */
const FIRST_DAY = "2000-01-01";
const LAST_DAY = "2100-12-31";

const dayOf = (value: unknown) => (typeof value === "string" && isDay(value) && value >= FIRST_DAY && value <= LAST_DAY ? value : null);

/**
 * The span an address names. Days picked by hand win over a named stretch; given the wrong way round, they
 * are turned about. Whatever is neither a day nor a known stretch reads as all of time.
 */
export function readSpan(params: SpanParams): Span {
  const from = dayOf(params.from);
  const to = dayOf(params.to);
  if (from && to && from > to) return { kind: "days", from: to, to: from };
  if (from || to) return { kind: "days", from, to };
  return { kind: "period", period: PERIODS.find((known) => known === params.period) ?? "all" };
}

/** The span as the end of an address: "" for all of time, "?period=month", "?from=2026-11-01&to=2026-11-15". */
export function spanQuery(span: Span): string {
  if (span.kind === "period") return span.period === "all" ? "" : `?period=${span.period}`;
  const parts = [span.from && `from=${span.from}`, span.to && `to=${span.to}`].filter(Boolean);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

/** Days picked by hand, in words: "1 ნოე 2026 – 15 ნოე 2026", "1 ნოე 2026-დან", "15 ნოე 2026-მდე". */
export function daysLabel(from: string | null, to: string | null): string {
  if (from && to) return from === to ? formatDay(from) : `${formatDay(from)} – ${formatDay(to)}`;
  if (from) return `${formatDay(from)}-დან`;
  return to ? `${formatDay(to)}-მდე` : "";
}

/** From which moment a stretch of time runs, and the first moment after it; null: open on that side. */
export type Range = { from: Date | null; to: Date | null };

/** Midnight in Georgia at the start of a day: four hours before midnight UTC. */
const startOfDay = (day: string) => new Date(Date.parse(`${day}T00:00:00.000Z`) - GEORGIA_UTC_OFFSET_HOURS * 3_600_000);

/** The moments a span covers, on Georgia's clock. `today` is "YYYY-MM-DD". */
export function rangeOf(span: Span, today: string): Range {
  if (span.kind === "days") return { from: span.from ? startOfDay(span.from) : null, to: span.to ? startOfDay(addDays(span.to, 1)) : null };
  if (span.period === "all") return { from: null, to: null };
  const [year, month] = today.split("-").map(Number);
  const start = (y: number, m: number) => new Date(Date.UTC(y, m, 1) - GEORGIA_UTC_OFFSET_HOURS * 3_600_000);
  if (span.period === "year") return { from: start(year, 0), to: start(year + 1, 0) };
  // "quarter" is this month and the two before it.
  return { from: start(year, month - (span.period === "quarter" ? 3 : 1)), to: start(year, month) };
}

/** What a moment must be to lie in a range, as the database is asked; undefined: every moment does. */
export function inRange(range: Range): { $gte?: Date; $lt?: Date } | undefined {
  if (!range.from && !range.to) return undefined;
  return { ...(range.from && { $gte: range.from }), ...(range.to && { $lt: range.to }) };
}
