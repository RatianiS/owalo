"use server";

import { getSession } from "@/lib/admin/auth";
import { asAdmin, fail, objectId } from "@/lib/admin/input";
import { MAX_PRICE, isPrice, type PriceOperation } from "@/lib/admin/price-math";
import * as store from "@/lib/admin/prices";
import { refreshCatalog } from "@/lib/admin/revalidate";
import type { ActionResult, PriceInput } from "@/lib/admin/types";

// What the prices screen does. Each action checks the session (`asAdmin`), reads what the browser sent as if
// a stranger had sent it, changes the database, and ends by making the site show the new prices at once.

/** As many prices as one step may change: more than the catalogue has variants. */
const MAX_ITEMS = 5000;

const isHandle = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,80}$/.test(value);
const isVariantId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{1,40}$/.test(value);

/** What was asked of the prices, as the history will tell it — or null for what is no operation at all. */
function readOperation(value: unknown): PriceOperation | null {
  if (typeof value !== "object" || value === null) return null;
  const { kind, value: amount, rounded } = value as { kind?: unknown; value?: unknown; rounded?: unknown };
  const number = typeof amount === "number" && Number.isFinite(amount) ? amount : null;
  switch (kind) {
    case "percent":
      return number !== null && number !== 0 && Math.abs(number) <= 1000 ? { kind, value: Math.round(number * 100) / 100, rounded: rounded === true } : null;
    case "amount":
      return number !== null && number !== 0 && Math.abs(number) <= MAX_PRICE ? { kind, value: Math.round(number), rounded: rounded === true } : null;
    case "exact":
      return isPrice(amount) ? { kind, value: amount } : null;
    case "formula":
    case "manual":
      return { kind };
    default:
      return null;
  }
}

/**
 * Sets the prices that the screen showed in its preview: for each variant the price by hand — a whole number
 * of lari —, or null for "back to the formula". `operation` says what was asked, for the history.
 */
export async function savePrices(items: PriceInput[], operation: PriceOperation): Promise<ActionResult<{ changed: number }>> {
  return asAdmin("save prices", async () => {
    if (!Array.isArray(items) || items.length === 0) return fail("აირჩიე მინიმუმ ერთი ვარიანტი.");
    if (items.length > MAX_ITEMS) return fail("ერთ ჯერზე ძალიან ბევრი ფასია. გაყავი ორ ნაწილად.");
    const asked = readOperation(operation);
    if (!asked) return fail("აირჩიე, როგორ შეიცვალოს ფასი.");

    const changes = new Map<string, PriceInput>();
    for (const item of items) {
      if (!isHandle(item?.handle) || !isVariantId(item?.variantId)) return fail("ვარიანტი ვერ მოიძებნა. განაახლე გვერდი.");
      if (item.priceGel !== null && !isPrice(item.priceGel)) return fail(`ფასი უნდა იყოს მთელი რიცხვი ლარში, 1-დან ${MAX_PRICE}-მდე.`);
      // A variant named twice gets the price named last.
      changes.set(item.variantId, { handle: item.handle, variantId: item.variantId, priceGel: item.priceGel });
    }

    const session = await getSession();
    const { changed } = await store.applyPrices([...changes.values()], asked, session?.username ?? "");
    if (changed === 0) return fail("ფასები უკვე ასეთია — შესაცვლელი არაფერია.");
    refreshCatalog();
    return { ok: true, data: { changed } };
  });
}

/** Takes a change of prices back; hands back how many prices went back and how many had been changed again since. */
export async function undoPrices(id: string): Promise<ActionResult<{ restored: number; skipped: number }>> {
  return asAdmin("undo prices", async () => {
    const change = objectId(id);
    const undone = change ? await store.undoPriceChange(change) : "notFound";
    if (undone === "notFound") return fail("ცვლილება ვერ მოიძებნა. განაახლე გვერდი.");
    if (undone === "alreadyUndone") return fail("ეს ცვლილება უკვე გაუქმებულია.");
    refreshCatalog();
    return { ok: true, data: undone };
  });
}
