"use server";

import { asAdmin, day, fail, money, objectId, positive, text, whole } from "@/lib/admin/input";
import * as store from "@/lib/admin/purchases";
import { refreshCatalog } from "@/lib/admin/revalidate";
import type { ActionResult, PurchaseInput } from "@/lib/admin/types";
import { COST_BASES, COST_KINDS, CURRENCIES, type CostBasis, type CostKind, type Currency } from "@/lib/stock";

// What the stock screens do. Each action checks the session (`asAdmin`), reads what the browser sent as if
// a stranger had sent it, and changes the database. A purchase changes what stands on the shop's shelf, and
// whether a colour is on the shelf is something the site shows: every action here ends by telling the site
// to look again.

const NOT_FOUND = "შესყიდვა ვერ მოიძებნა — შესაძლოა უკვე წაშლილია. განაახლე გვერდი.";
const MAX_LINES = 200;
const MAX_COSTS = 30;
const MAX_USD = 100_000;

const problems: Record<store.PurchaseProblem, string> = {
  notFound: NOT_FOUND,
  missingProduct: "არჩეული პროდუქტი კატალოგში აღარ არის. განაახლე გვერდი და აირჩიე თავიდან.",
  taken: "ამ შესყიდვის ცალები უკვე შეკვეთებშია ან ზარალად არის ჩაწერილი: რაოდენობა იმაზე ნაკლები ვერ იქნება, რაც აღებულია. ჯერ ის ჩანაწერები შეცვალე.",
};

const isKind = (value: unknown): value is CostKind => COST_KINDS.includes(value as CostKind);
const isBasis = (value: unknown): value is CostBasis => COST_BASES.includes(value as CostBasis);
const isCurrency = (value: unknown): value is Currency => CURRENCIES.includes(value as Currency);

/** Writes a purchase down, or changes one; hands back its id and its number. */
export async function savePurchase(input: PurchaseInput): Promise<ActionResult<{ id: string; number: string }>> {
  return asAdmin("save purchase", async () => {
    const id = input?.id === undefined ? null : objectId(input.id);
    if (input?.id !== undefined && !id) return fail(NOT_FOUND);

    const purchasedAt = day(input?.purchasedAt);
    if (!purchasedAt) return fail("მიუთითე შესყიდვის თარიღი.");
    const arrivedAt = input?.arrivedAt ? day(input.arrivedAt) : null;
    if (input?.arrivedAt && !arrivedAt) return fail("ჩამოსვლის თარიღი არასწორია.");

    const usdRate = positive(input?.usdRate, 1000);
    if (usdRate === null) return fail("მიუთითე დოლარის კურსი — რამდენი ლარი ღირდა ერთი დოლარი.");

    if (!Array.isArray(input?.lines) || input.lines.length === 0) return fail("დაამატე მინიმუმ ერთი პროდუქტი.");
    if (input.lines.length > MAX_LINES) return fail(`ერთ შესყიდვაში მაქსიმუმ ${MAX_LINES} სტრიქონია.`);

    const lines: store.PurchaseDraftLine[] = [];
    for (const line of input.lines) {
      const quantity = whole(line?.quantity, 1, 9999);
      if (quantity === null) return fail("რაოდენობა უნდა იყოს მთელი რიცხვი, მინიმუმ 1.");
      const unitUsd = money(line?.unitUsd, MAX_USD);
      if (unitUsd === null) return fail("მიუთითე თითოეული პროდუქტის ფასი დოლარში.");

      const serve: store.PurchaseDraftLine["serve"] = [];
      for (const target of Array.isArray(line?.serve) ? line.serve.slice(0, 100) : []) {
        const orderId = objectId(target?.orderId);
        const lineId = text(target?.lineId, 40);
        if (orderId && lineId) serve.push({ orderId, lineId });
      }

      const lineId = text(line?.lineId, 40);
      const handle = text(line?.handle, 90);
      const variantId = text(line?.variantId, 40);
      if (lineId) lines.push({ lineId, quantity, unitUsd, serve });
      else if (handle && variantId) lines.push({ handle, variantId, quantity, unitUsd, serve });
      else return fail(problems.missingProduct);
    }

    const costs: store.PurchaseDraft["costs"] = [];
    for (const cost of Array.isArray(input?.costs) ? input.costs.slice(0, MAX_COSTS) : []) {
      // A row of the form that was left empty is no cost.
      if (cost?.amount === null || cost?.amount === undefined) continue;
      const amount = money(cost.amount, 10_000_000);
      if (amount === null) return fail("ხარჯის თანხა არასწორია.");
      if (amount === 0) continue;
      if (!isKind(cost.kind) || !isBasis(cost.basis) || !isCurrency(cost.currency)) return fail("ხარჯის სტრიქონი არასწორია. განაახლე გვერდი.");
      costs.push({ kind: cost.kind, label: text(cost.label, 60), amount, currency: cost.currency, basis: cost.basis });
    }

    const saved = await store.savePurchase({ id, purchasedAt, arrivedAt, usdRate, lines, costs, note: text(input?.note, 1000) });
    if (typeof saved === "string") return fail(problems[saved]);
    refreshCatalog();
    return { ok: true, data: saved };
  });
}

/** Says that a purchase has arrived on the given day — or, with null, that it is still on its way. */
export async function markArrived(id: string, arrived: string | null): Promise<ActionResult> {
  return asAdmin("purchase arrived", async () => {
    const purchase = objectId(id);
    const arrivedAt = arrived === null ? null : day(arrived);
    if (arrived !== null && !arrivedAt) return fail("ჩამოსვლის თარიღი არასწორია.");
    if (!purchase || !(await store.setPurchaseArrived(purchase, arrivedAt))) return fail(NOT_FOUND);
    refreshCatalog();
    return { ok: true };
  });
}

/** Deletes a purchase — for one written down by mistake. Not while its pieces are in orders or among the losses. */
export async function deletePurchase(id: string): Promise<ActionResult> {
  return asAdmin("delete purchase", async () => {
    const purchase = objectId(id);
    const removed = purchase ? await store.removePurchase(purchase) : "notFound";
    if (removed !== true) return fail(problems[removed]);
    refreshCatalog();
    return { ok: true };
  });
}
