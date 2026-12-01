import { COLOR, MATERIAL, SIZE, type Selection } from "@/lib/catalog";
import type { OrderStatus } from "@/lib/order-types";
import type { CostBasis, CostKind, ExpenseCategory } from "@/lib/stock";

// How the admin panel writes money, days and the names of things. Everything is formatted by hand rather
// than by the browser's own rules, so that the server and the browser always print the same text.

/** "1 250 ₾", "185.50 ₾": lari with the thousands set apart, tetri only where there are any. */
export function formatMoney(gel: number): string {
  const rounded = Math.round(gel * 100) / 100;
  const [whole, tetri] = Math.abs(rounded).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${rounded < 0 ? "−" : ""}${grouped}${tetri === "00" ? "" : `.${tetri}`} ₾`;
}

/** "$34.99", "$1 250": dollars, cents only where there are any. */
export function formatUsd(usd: number): string {
  const rounded = Math.round(usd * 100) / 100;
  const [whole, cents] = Math.abs(rounded).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${rounded < 0 ? "−" : ""}$${grouped}${cents === "00" ? "" : `.${cents}`}`;
}

/** "2.5907": a rate of exchange as the National Bank writes it — four places, always. */
export function formatRate(rate: number): string {
  return rate.toFixed(4);
}

/** "41%", "−3.5%": a share in per cent, to one decimal place at most. */
export function formatPercent(percent: number): string {
  const rounded = Math.round(percent * 10) / 10;
  return `${rounded < 0 ? "−" : ""}${Math.abs(rounded)}%`;
}

const MONTHS_SHORT = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
const MONTHS = [
  "იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი",
  "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი",
];

/** "2026-11-29" → "29 ნოე 2026". */
export function formatDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS_SHORT[month - 1]} ${year}`;
}

/** "2026-11" → "ნოემბერი 2026". */
export function formatMonth(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return `${MONTHS[index - 1]} ${year}`;
}

/** Whole days from `from` to `to`, both "YYYY-MM-DD"; negative when `to` is the earlier one. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whether a text is a real day written "YYYY-MM-DD". */
export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

/** Georgia's clock is four hours ahead of UTC all year round: it has no summer time. */
export const GEORGIA_UTC_OFFSET_HOURS = 4;
export const GEORGIA_TIME_ZONE = "Asia/Tbilisi";

/** The date in Georgia at a given moment — now, unless told otherwise. */
export function dayInGeorgia(at: Date = new Date()): string {
  return new Date(at.getTime() + GEORGIA_UTC_OFFSET_HOURS * 3_600_000).toISOString().slice(0, 10);
}

/** The time of day in Georgia at a given moment: "18:05". */
export function clockInGeorgia(at: Date): string {
  return new Date(at.getTime() + GEORGIA_UTC_OFFSET_HOURS * 3_600_000).toISOString().slice(11, 16);
}

/** The month a day is in: "2026-11-29" → "2026-11". */
export function monthOf(day: string): string {
  return day.slice(0, 7);
}

/**
 * A variant's options as one line, the colour last: "24oz · Stainless Steel · Denim". `skip` leaves out
 * what is said elsewhere — the colour, where a list is of colours.
 */
export function optionsLabel(options: Selection, skip: string[] = []): string {
  const first = [SIZE, MATERIAL];
  const names = [
    ...first.filter((name) => name in options),
    ...Object.keys(options).filter((name) => !first.includes(name) && name !== COLOR),
    ...(COLOR in options ? [COLOR] : []),
  ];
  return names
    .filter((name) => !skip.includes(name))
    .map((name) => options[name])
    .filter(Boolean)
    .join(" · ");
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "ახალი",
  in_progress: "პროცესშია",
  delayed: "შეფერხება",
  sold: "გაიყიდა",
  cancelled: "გაუქმდა",
};

/** The colours of a status wherever it is shown as a mark. */
export const STATUS_STYLES: Record<OrderStatus, string> = {
  new: "bg-violet-100 text-violet-900",
  in_progress: "bg-sky-100 text-sky-900",
  delayed: "bg-amber-100 text-amber-900",
  sold: "bg-emerald-100 text-emerald-900",
  cancelled: "bg-haze text-slate",
};

/** The statuses a sale written down by hand can have; "new" is what an order sent from the site starts as. */
export const MANUAL_STATUSES = ["in_progress", "delayed", "sold", "cancelled"] as const satisfies readonly OrderStatus[];

/** An order still on its way: neither sold nor called off. */
export function isOpen(status: OrderStatus): boolean {
  return status === "new" || status === "in_progress" || status === "delayed";
}

export const KIND_LABELS = { drinkware: "ბოთლი / ჭიქა", bag: "ჩანთა", accessory: "აქსესუარი" } as const;

/** What bringing a purchase over costs, in the order the purchase form offers it. */
export const COST_LABELS: Record<CostKind, string> = {
  transport: "ტრანსპორტირება",
  declaration: "დეკლარაცია",
  customs: "საბაჟო",
  vat: "დღგ",
  other: "სხვა ხარჯი",
};

export const BASIS_LABELS: Record<CostBasis, string> = { value: "ღირებულებით", quantity: "რაოდენობით" };

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  unexpected: "გაუთვალისწინებელი",
  ads: "რეკლამა",
  loss: "ზარალი",
  delivery: "მიტანა",
  other: "სხვა",
};

/** The colours of an expense's category wherever it is shown as a mark. */
export const EXPENSE_STYLES: Record<ExpenseCategory, string> = {
  unexpected: "bg-amber-100 text-amber-900",
  ads: "bg-sky-100 text-sky-900",
  loss: "bg-rose-100 text-rose-900",
  delivery: "bg-violet-100 text-violet-900",
  other: "bg-haze text-slate",
};
