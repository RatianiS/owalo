import "server-only";
import type { Document, Filter } from "mongodb";
import { cache } from "react";
import { fileContent } from "@/data/content";
import { COLOR, SIZE } from "@/lib/catalog";
import { META_ID, metaOf, productsOf } from "@/lib/catalog-db";
import type { ProductDoc, VariantDoc } from "@/lib/catalog-docs";
import { readContent } from "@/lib/content-db";
import { IMAGE_BASE } from "@/lib/images";
import { getDb } from "@/lib/mongodb";
import { toGel } from "@/lib/pricing";
import { optionsLabel } from "./format";
import { categoryList, owalaPlacement } from "./products";
import type { AdminCategory, AdminContent, ApproveInput, NewsCard, NewsVariant } from "./types";

// What is new at Owala, as the admin panel shows it and decides about it.
//
// The sync adds a model Owala has and the shop has not — and a new colour or size of a model the shop has —
// with the mark "pending" (`scripts/lib/catalog-merge.mjs`): it is in the database, with its photos and its
// dollar price, and not on the site. Here the shop looks at it and says yes — the mark comes off, and the
// site shows it at once — or no: the mark becomes "rejected", which the sync keeps, so that the same thing
// is not offered again.
//
// A model can be taken in by some of its colours only: those are on the site, the others go on waiting.
// A model that was turned down as a whole stays out, new colours of it included, until it is put back.
//
// Like the other stores of the panel, this one trusts what it is given: the server actions check what a
// browser sent and who is signed in (`src/app/admin/news/actions.ts`).

/**
 * The models that have something waiting: neither deleted, nor gone from Owala, nor turned down as a whole,
 * and with a variant that waits for the shop's word and that Owala still has.
 */
const WITH_NEWS: Filter<ProductDoc> = {
  deleted: { $ne: true },
  gone: { $ne: true },
  review: { $ne: "rejected" },
  variants: { $elemMatch: { review: "pending", deleted: { $ne: true }, gone: { $ne: true } } },
};

/**
 * How many models have something that waits for the shop's word — the number beside "Owala-ს სიახლეები".
 * Asked once for a page however many places show it.
 */
export const newsCount = cache(async (): Promise<number> => productsOf(await getDb()).countDocuments(WITH_NEWS));

const isWaiting = (variant: VariantDoc) => variant.review === "pending" && !variant.deleted && !variant.gone;

function toNewsVariant(variant: VariantDoc): NewsVariant {
  return {
    id: variant.id,
    sku: variant.sku,
    group: optionsLabel(variant.options, [COLOR]),
    color: variant.options[COLOR] ?? null,
    label: optionsLabel(variant.options),
    image: variant.image,
    hex: variant.hex ?? null,
    available: variant.available,
    usd: variant.usd ?? null,
    formulaGel: typeof variant.usd === "number" ? toGel(variant.usd) : null,
    priceGel: variant.priceGel ?? null,
    review: variant.review === "rejected" ? "rejected" : "pending",
  };
}

/**
 * Everything the news screen shows: the models with something waiting, the ones with something turned down,
 * and the categories a model can be listed in.
 */
export async function listNews(): Promise<{ waiting: NewsCard[]; rejected: NewsCard[]; categories: AdminCategory[] }> {
  const db = await getDb();
  const [docs, meta, stored] = await Promise.all([
    productsOf(db)
      .find({ deleted: { $ne: true }, gone: { $ne: true }, $or: [{ review: { $exists: true } }, { "variants.review": { $exists: true } }] }, { projection: { _id: 0 } })
      .sort({ position: 1, createdAt: 1 })
      .toArray(),
    metaOf(db).findOne({ _id: META_ID }, { projection: { categories: 1 } }),
    readContent(db),
  ]);

  const textOf = (handle: string): AdminContent => {
    if (Object.hasOwn(stored, handle)) return { content: stored[handle], source: "database" };
    const written = fileContent(handle);
    return written ? { content: written, source: "file" } : { content: null, source: null };
  };

  const cards = docs.map((doc): NewsCard => {
    const pending = doc.variants.filter(isWaiting);
    const turnedDown = doc.variants.filter((variant) => variant.review === "rejected" && !variant.deleted && !variant.gone);
    // The face of the card: the first of what it is about.
    const shown = pending.length > 0 ? pending : turnedDown.length > 0 ? turnedDown : doc.variants;
    const sizes = [...new Set(shown.flatMap((variant) => variant.options[SIZE] ?? []))];
    return {
      handle: doc.handle,
      title: doc.title,
      kind: doc.kind,
      isNew: doc.review !== undefined,
      rejected: doc.review === "rejected",
      image: shown[0]?.image ?? null,
      gallery: (shown[0]?.gallery ?? []).slice(0, 6),
      sizes,
      colors: new Set(shown.flatMap((variant) => variant.options[COLOR] ?? [])).size,
      owalaCategories: owalaPlacement(doc.handle, meta?.categories),
      categories: doc.categories ?? null,
      pending: pending.map(toNewsVariant),
      rejectedVariants: turnedDown.map(toNewsVariant),
      inShop: doc.variants.filter((variant) => !variant.review && !variant.deleted).length,
      guide: doc.guide ? `${IMAGE_BASE}${doc.guide}` : null,
      text: textOf(doc.handle),
    };
  });

  return {
    waiting: cards.filter((card) => !card.rejected && card.pending.length > 0),
    rejected: cards.filter((card) => card.rejected || card.rejectedVariants.length > 0),
    categories: categoryList(meta?.categories),
  };
}

/** Changes one product and says that it is another one than a sync may have read (`rev`). False where nothing matched. */
async function change(filter: Document, update: Document, arrayFilters?: Document[]): Promise<boolean> {
  const result = await productsOf(await getDb()).updateOne(
    filter,
    { ...update, $set: { ...(update.$set as Document | undefined), updatedAt: new Date() }, $inc: { rev: 1 } },
    arrayFilters ? { arrayFilters } : undefined,
  );
  return result.matchedCount > 0;
}

/**
 * Takes what waits into the shop: the named variants of a model, or — with `variantIds` null — every one
 * that waits. A new model becomes a model of the shop's with it; variants not named go on waiting. Prices set
 * by hand are stored as such, and the categories as the shop's own placement — unless they are the very ones
 * Owala's menu has it in, which the model then goes on following.
 */
export async function approveNews({ handle, variantIds, prices, categories }: ApproveInput): Promise<boolean> {
  const db = await getDb();
  const [doc, meta] = await Promise.all([
    productsOf(db).findOne({ handle, review: { $ne: "rejected" } }, { projection: { handle: 1, review: 1, "variants.id": 1, "variants.review": 1 } }),
    categories ? metaOf(db).findOne({ _id: META_ID }, { projection: { categories: 1 } }) : null,
  ]);
  if (!doc) return false;
  const waiting = new Set(doc.variants.filter((variant) => variant.review === "pending").map((variant) => variant.id));
  const chosen = variantIds === null ? [...waiting] : variantIds.filter((id) => waiting.has(id));
  if (chosen.length === 0) return false;

  const set: Document = {};
  const unset: Document = { "variants.$[ok].review": "" };
  const arrayFilters: Document[] = [{ "ok.id": { $in: chosen }, "ok.review": "pending" }];
  if (doc.review === "pending") unset.review = "";

  const byPrice = new Map<number, string[]>();
  for (const id of chosen) {
    const price = prices[id];
    if (typeof price === "number") byPrice.set(price, [...(byPrice.get(price) ?? []), id]);
  }
  [...byPrice].forEach(([price, ids], index) => {
    set[`variants.$[p${index}].priceGel`] = price;
    arrayFilters.push({ [`p${index}.id`]: { $in: ids } });
  });

  if (categories) {
    const owala = owalaPlacement(handle, meta?.categories);
    const same = owala.length === categories.length && owala.every((category) => categories.includes(category));
    if (same) unset.categories = "";
    else set.categories = categories;
  }
  return change({ handle }, { $set: set, $unset: unset }, arrayFilters);
}

/**
 * Turns down what waits: the named variants, or — with `variantIds` null — the whole of it. A new model that
 * is turned down as a whole is marked itself: it stays out, and so does every colour Owala adds to it later.
 */
export async function rejectNews(handle: string, variantIds: string[] | null): Promise<boolean> {
  if (variantIds === null) {
    // A model the shop does not have yet: the model itself is turned down.
    if (await change({ handle, review: "pending" }, { $set: { review: "rejected" } })) return true;
  }
  return change(
    { handle },
    { $set: { "variants.$[no].review": "rejected" } },
    [{ "no.review": "pending", ...(variantIds && { "no.id": { $in: variantIds } }) }],
  );
}

/** Puts what was turned down back among what waits: the named variants, or the whole model with all of them. */
export async function restoreNews(handle: string, variantIds: string[] | null): Promise<boolean> {
  const model = variantIds === null ? await change({ handle, review: "rejected" }, { $set: { review: "pending" } }) : false;
  const variants = await change(
    { handle },
    { $set: { "variants.$[back].review": "pending" } },
    [{ "back.review": "rejected", ...(variantIds && { "back.id": { $in: variantIds } }) }],
  );
  return model || variants;
}
