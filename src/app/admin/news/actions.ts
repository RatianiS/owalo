"use server";

import { asAdmin, fail, strings } from "@/lib/admin/input";
import * as store from "@/lib/admin/news";
import { MAX_PRICE, isPrice } from "@/lib/admin/price-math";
import { refreshCatalog, refreshPanel } from "@/lib/admin/revalidate";
import type { ActionResult, ApproveInput } from "@/lib/admin/types";

// What the screen of Owala's news does. Each action checks the session (`asAdmin`), reads what the browser
// sent as if a stranger had sent it, and changes the database. Taking something into the shop puts it on the
// site, which is told to show it at once; turning something down or putting it back changes nothing the site
// shows, so only the panel's own pages are drawn again.

const NOT_FOUND = "ეს სიახლე ვერ მოიძებნა — შესაძლოა უკვე დამატებული ან უარყოფილია. განაახლე გვერდი.";

/** A product's handle as the catalogue writes them — or null for anything else. */
function handleOf(value: unknown): string | null {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,80}$/.test(value) ? value : null;
}

const isVariantId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{1,40}$/.test(value);

/** The ids of the chosen variants; null for "all of them"; false for a list that is none. */
function idsOf(value: unknown): string[] | null | false {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length === 0 || value.length > 1000 || !value.every(isVariantId)) return false;
  return [...new Set(value)];
}

/**
 * Adds what waits to the site: the named variants of a model, or all that wait. Prices typed on the card
 * are stored as prices set by hand; the rest follow the formula.
 */
export async function approve(input: ApproveInput): Promise<ActionResult> {
  return asAdmin("approve news", async () => {
    const handle = handleOf(input?.handle);
    const variantIds = idsOf(input?.variantIds);
    if (!handle || variantIds === false) return fail(NOT_FOUND);

    const prices: Record<string, number> = {};
    const typed = typeof input?.prices === "object" && input.prices !== null ? Object.entries(input.prices).slice(0, 2000) : [];
    for (const [id, price] of typed) {
      if (!isVariantId(id)) continue;
      if (!isPrice(price)) return fail(`ფასი უნდა იყოს მთელი რიცხვი ლარში, 1-დან ${MAX_PRICE}-მდე.`);
      prices[id] = price;
    }
    const categories = input?.categories === null || input?.categories === undefined ? null : strings(input.categories, 12, 60).filter((category) => /^[a-z0-9-]+$/.test(category));

    if (!(await store.approveNews({ handle, variantIds, prices, categories }))) return fail(NOT_FOUND);
    refreshCatalog();
    return { ok: true };
  });
}

/** Turns down what waits: the named variants, or — with null — the whole of it. The sync will not offer it again. */
export async function reject(handle: string, variantIds: string[] | null): Promise<ActionResult> {
  return asAdmin("reject news", async () => {
    const product = handleOf(handle);
    const chosen = idsOf(variantIds);
    if (!product || chosen === false || !(await store.rejectNews(product, chosen))) return fail(NOT_FOUND);
    refreshPanel();
    return { ok: true };
  });
}

/** Puts what was turned down back among what waits. */
export async function restore(handle: string, variantIds: string[] | null): Promise<ActionResult> {
  return asAdmin("restore news", async () => {
    const product = handleOf(handle);
    const chosen = idsOf(variantIds);
    if (!product || chosen === false || !(await store.restoreNews(product, chosen))) return fail(NOT_FOUND);
    refreshPanel();
    return { ok: true };
  });
}
