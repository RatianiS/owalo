import { roundToShelfPrice } from "@/lib/pricing";

// How the prices screen changes many prices at once. Pure, so that the browser shows what a change would do
// before anything is saved — and what is saved is exactly the numbers that were shown.

/**
 * What was asked of the chosen prices:
 * - "percent": every price raised (or, below zero, lowered) by so many per cent;
 * - "amount": by so many lari;
 * - "exact": every price set to one number;
 * - "formula": the price set by hand taken away — back to what Owala's dollar price comes to;
 * - "manual": prices typed one by one (the product's own page, or a price corrected in the preview);
 * - "undo": an earlier change taken back.
 * `rounded`: the result was brought to the nearest price ending in 5 or 9, the way the shop's prices end.
 */
export type PriceOperation =
  | { kind: "percent"; value: number; rounded: boolean }
  | { kind: "amount"; value: number; rounded: boolean }
  | { kind: "exact"; value: number }
  | { kind: "formula" }
  | { kind: "manual" }
  | { kind: "undo" };

export const MAX_PRICE = 100_000;

/** A price is a whole number of lari, one at least. */
export function isPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_PRICE;
}

/**
 * The regular price a variant would have after the operation — or null where it would have none set by hand
 * any more ("formula"). A change by per cent or by lari starts from the regular price in force, the one a
 * discount is taken off; the discount itself stays as it is.
 */
export function priceAfter(regularGel: number, operation: PriceOperation): number | null {
  if (operation.kind === "formula") return null;
  if (operation.kind === "exact") return operation.value;
  if (operation.kind === "manual" || operation.kind === "undo") return regularGel;

  const moved = operation.kind === "percent" ? regularGel * (1 + operation.value / 100) : regularGel + operation.value;
  const whole = Math.round(moved);
  return Math.min(MAX_PRICE, Math.max(1, operation.rounded ? roundToShelfPrice(whole) : whole));
}

/** An operation in the words of the history: "+7%, დამრგვალებით", "−10 ₾", "ფასი 199 ₾". */
export function operationText(operation: PriceOperation): string {
  const sign = (value: number) => (value < 0 ? "−" : "+");
  switch (operation.kind) {
    case "percent":
      return `${sign(operation.value)}${Math.abs(operation.value)}%${operation.rounded ? ", დამრგვალებით" : ""}`;
    case "amount":
      return `${sign(operation.value)}${Math.abs(operation.value)} ₾${operation.rounded ? ", დამრგვალებით" : ""}`;
    case "exact":
      return `ზუსტი ფასი ${operation.value} ₾`;
    case "formula":
      return "ფორმულის ფასზე დაბრუნება";
    case "undo":
      return "ცვლილების გაუქმება";
    default:
      return "ხელით";
  }
}
