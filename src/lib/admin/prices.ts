import "server-only";
import type { AnyBulkWriteOperation, Document, ObjectId } from "mongodb";
import { META_ID, metaOf, productsOf } from "@/lib/catalog-db";
import { priceOf, regularGel, type ProductDoc } from "@/lib/catalog-docs";
import { SIZE } from "@/lib/catalog";
import { getDb } from "@/lib/mongodb";
import { toGel } from "@/lib/pricing";
import { clockInGeorgia, dayInGeorgia, optionsLabel } from "./format";
import type { PriceOperation } from "./price-math";
import { WITHOUT_GALLERIES, categoryList, placementOf } from "./products";
import type { AdminCategory, AdminPriceChange, PriceChangeItem, PriceInput, PriceRow } from "./types";

// Prices as the prices screen reads and changes them: every variant of the catalogue as one row, many of
// them changed in one step, and a history of those steps that can take each of them back.
//
// A price set here is the variant's `priceGel` — the price set by hand, which the sync never touches
// (`src/lib/catalog-docs.ts`). Like the other stores of the panel, this one trusts what it is given: the
// server actions check what a browser sent and who is signed in (`src/app/admin/prices/actions.ts`).

const PRICE_CHANGES = "priceChanges";

/** One change of prices, as it lies in the `priceChanges` collection. */
type PriceChangeDoc = {
  at: Date;
  /** The admin who made it. */
  by: string;
  operation: PriceOperation;
  items: PriceChangeItem[];
  undone?: { at: Date; restored: number; skipped: number };
};

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Every variant that has a price to change: of the models that are neither deleted nor gone from Owala nor
 * still waiting to be taken into the shop — hidden ones included —, in the catalogue's order.
 */
export async function listPriceRows(): Promise<{ rows: PriceRow[]; categories: AdminCategory[] }> {
  const db = await getDb();
  const [docs, meta] = await Promise.all([
    productsOf(db)
      .find({ deleted: { $ne: true }, gone: { $ne: true }, review: { $exists: false } }, { projection: WITHOUT_GALLERIES })
      .sort({ position: 1, createdAt: 1 })
      .toArray(),
    metaOf(db).findOne({ _id: META_ID }, { projection: { categories: 1 } }),
  ]);

  const rows: PriceRow[] = [];
  for (const doc of docs) {
    const categories = placementOf(doc, meta?.categories);
    for (const variant of doc.variants) {
      if (variant.deleted || variant.gone || variant.review) continue;
      const regular = regularGel(variant);
      const price = priceOf(variant, doc);
      if (regular === null || !price) continue;
      rows.push({
        handle: doc.handle,
        title: doc.title,
        categories,
        variantId: variant.id,
        sku: variant.sku,
        label: optionsLabel(variant.options),
        size: variant.options[SIZE] ?? null,
        image: variant.image,
        usd: variant.usd ?? null,
        formulaGel: typeof variant.usd === "number" ? toGel(variant.usd) : null,
        priceGel: variant.priceGel ?? null,
        regularGel: regular,
        gel: price.gel,
        discount: price.discount ?? 0,
        hidden: Boolean(doc.hidden || variant.hidden),
      });
    }
  }
  return { rows, categories: categoryList(meta?.categories) };
}

function toAdminChange(doc: PriceChangeDoc & { _id: ObjectId }): AdminPriceChange {
  return {
    id: doc._id.toHexString(),
    day: dayInGeorgia(doc.at),
    time: clockInGeorgia(doc.at),
    by: doc.by,
    operation: doc.operation,
    items: doc.items,
    undone: doc.undone ? { day: dayInGeorgia(doc.undone.at), restored: doc.undone.restored, skipped: doc.undone.skipped } : null,
  };
}

/** The newest changes of prices, at most `limit` of them. */
export async function listPriceChanges(limit = 30): Promise<AdminPriceChange[]> {
  const docs = await (await getDb()).collection<PriceChangeDoc>(PRICE_CHANGES).find({}).sort({ at: -1 }).limit(limit).toArray();
  return docs.map(toAdminChange);
}

// ── changing ─────────────────────────────────────────────────────────────────────────────────────────────

/** The update that gives the named variants of one product their new prices, each price once. */
function priceUpdate(handle: string, prices: Map<string, number | null>, now: Date): AnyBulkWriteOperation<ProductDoc> {
  const set: Record<string, unknown> = { updatedAt: now };
  const unset: Record<string, ""> = {};
  const arrayFilters: Document[] = [];

  const byPrice = new Map<number, string[]>();
  const toFormula: string[] = [];
  for (const [id, price] of prices) {
    if (price === null) toFormula.push(id);
    else byPrice.set(price, [...(byPrice.get(price) ?? []), id]);
  }
  [...byPrice].forEach(([price, ids], index) => {
    set[`variants.$[p${index}].priceGel`] = price;
    arrayFilters.push({ [`p${index}.id`]: { $in: ids } });
  });
  if (toFormula.length > 0) {
    unset["variants.$[formula].priceGel"] = "";
    // A price is only taken away where Owala's dollar price stands behind it.
    arrayFilters.push({ "formula.id": { $in: toFormula }, "formula.usd": { $exists: true } });
  }
  return {
    updateOne: {
      filter: { handle },
      // Every change raises `rev`: a sync at work at the same moment notices and merges with it.
      update: { $set: set, ...(toFormula.length > 0 && { $unset: unset }), $inc: { rev: 1 } },
      arrayFilters,
    },
  };
}

/**
 * Sets the price by hand of many variants in one step — null takes it away, back to the formula's price —
 * and writes the step into the history: what each price was and what it became. A price that is what it was
 * already is passed over. Returns how many prices changed.
 */
export async function applyPrices(changes: PriceInput[], operation: PriceOperation, by: string): Promise<{ changed: number }> {
  const db = await getDb();
  const products = productsOf(db);
  const handles = [...new Set(changes.map((change) => change.handle))];
  const docs = await products.find({ handle: { $in: handles } }, { projection: WITHOUT_GALLERIES }).toArray();
  const byHandle = new Map(docs.map((doc) => [doc.handle, doc]));

  const now = new Date();
  const items: PriceChangeItem[] = [];
  const perProduct = new Map<string, Map<string, number | null>>();
  for (const change of changes) {
    const doc = byHandle.get(change.handle);
    const variant = doc?.variants.find((candidate) => candidate.id === change.variantId);
    if (!doc || !variant || variant.deleted) continue;
    const before = variant.priceGel ?? null;
    if (change.priceGel === before) continue;
    // Without a dollar price there is no formula to go back to: such a variant keeps the price it has.
    if (change.priceGel === null && typeof variant.usd !== "number") continue;

    const afterGel = change.priceGel ?? toGel(variant.usd as number);
    items.push({
      handle: doc.handle,
      variantId: variant.id,
      sku: variant.sku,
      title: doc.title,
      label: optionsLabel(variant.options),
      before,
      after: change.priceGel,
      beforeGel: regularGel(variant) ?? afterGel,
      afterGel,
    });
    const prices = perProduct.get(doc.handle) ?? new Map<string, number | null>();
    prices.set(variant.id, change.priceGel);
    perProduct.set(doc.handle, prices);
  }
  if (items.length === 0) return { changed: 0 };

  await products.bulkWrite(
    [...perProduct].map(([handle, prices]) => priceUpdate(handle, prices, now)),
    { ordered: false },
  );
  await db.collection<PriceChangeDoc>(PRICE_CHANGES).insertOne({ at: now, by, operation, items });
  return { changed: items.length };
}

/** Why a change could not be taken back. */
export type UndoProblem = "notFound" | "alreadyUndone";

/**
 * Takes a change of prices back: every variant gets the price it had before — or, where it had none set by
 * hand, the formula's again. A variant whose price has been changed again since is left as it is: the later
 * change is the one that counts.
 */
export async function undoPriceChange(id: ObjectId): Promise<{ restored: number; skipped: number } | UndoProblem> {
  const db = await getDb();
  const history = db.collection<PriceChangeDoc>(PRICE_CHANGES);
  const entry = await history.findOne({ _id: id });
  if (!entry) return "notFound";
  if (entry.undone) return "alreadyUndone";

  const products = productsOf(db);
  const handles = [...new Set(entry.items.map((item) => item.handle))];
  const docs = await products.find({ handle: { $in: handles } }, { projection: WITHOUT_GALLERIES }).toArray();
  const byHandle = new Map(docs.map((doc) => [doc.handle, doc]));

  const now = new Date();
  const perProduct = new Map<string, Map<string, number | null>>();
  let restored = 0;
  for (const item of entry.items) {
    const variant = byHandle.get(item.handle)?.variants.find((candidate) => candidate.id === item.variantId);
    if (!variant || (variant.priceGel ?? null) !== item.after) continue;
    const prices = perProduct.get(item.handle) ?? new Map<string, number | null>();
    prices.set(item.variantId, item.before);
    perProduct.set(item.handle, prices);
    restored += 1;
  }
  const skipped = entry.items.length - restored;

  if (restored > 0) {
    await products.bulkWrite(
      [...perProduct].map(([handle, prices]) => priceUpdate(handle, prices, now)),
      { ordered: false },
    );
  }
  // Marked only if nobody marked it meanwhile: two clicks take a change back once.
  await history.updateOne({ _id: id, undone: { $exists: false } }, { $set: { undone: { at: now, restored, skipped } } });
  return { restored, skipped };
}
