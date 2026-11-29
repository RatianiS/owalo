import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import type { Document, UpdateFilter } from "mongodb";
import { fileContent } from "@/data/content";
import { getMessages } from "@/i18n/messages";
import { COLOR, MATERIAL, SIZE, type Category, type Selection } from "@/lib/catalog";
import { META_ID, metaOf, productsOf } from "@/lib/catalog-db";
import {
  MANUAL_POSITION,
  discountOf,
  isDiscount,
  isShown,
  priceOf,
  regularGel,
  type ProductDoc,
  type SoldOutRule,
  type VariantDoc,
} from "@/lib/catalog-docs";
import { contentOf, toContent } from "@/lib/content-db";
import { getDb } from "@/lib/mongodb";
import { toGel } from "@/lib/pricing";
import { readSettings } from "@/lib/settings";
import { availabilityOf, readStock, type Availability } from "@/lib/stock-db";
import { optionsLabel } from "./format";
import { isDuplicateKey } from "./input";
import type {
  AdminCategory,
  AdminContent,
  AdminProduct,
  AdminProductSummary,
  AdminVariant,
  PickerItem,
  ProductInput,
  VariantInput,
  VariantPatch,
} from "./types";

// The catalogue as the admin panel reads and changes it. Reads come straight from the database — the panel
// shows what is there, hidden and deleted included. Every change to a product raises its `rev`, which is how
// a sync at work at the same moment notices and merges with it (`scripts/lib/catalog-merge.mjs`).
//
// The functions here trust what they are given: checking what a browser sent is the server actions' part
// (`src/app/admin/products/actions.ts`), as is asking who is signed in.

/** The options a variant added by hand can have, in the order they are stored and shown. */
export const OPTION_NAMES = [SIZE, MATERIAL, "Style", COLOR] as const;

/** The photos beyond the first are the bulk of a product's document, and no list of the panel shows them. */
export const WITHOUT_GALLERIES = { _id: 0, "variants.gallery": 0 } as const;

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────

/** Owala's categories under their Georgian names, for the forms that ask which a product belongs to. */
export function categoryList(categories: Category[] | undefined): AdminCategory[] {
  const names = getMessages("ka").categories as Record<string, string>;
  return (categories ?? []).map((category) => ({ handle: category.handle, title: names[category.handle] ?? category.title }));
}

/** Where Owala's menu lists a product: the handles of its categories. */
export function owalaPlacement(handle: string, categories: Category[] | undefined): string[] {
  return (categories ?? []).filter((category) => category.products.includes(handle)).map((category) => category.handle);
}

/** The categories a product is listed in: where the shop has placed it, else where Owala's menu has it (`siteCatalog`). */
export function placementOf(doc: Pick<ProductDoc, "handle" | "categories">, categories: Category[] | undefined): string[] {
  return doc.categories ?? owalaPlacement(doc.handle, categories);
}

/**
 * The shop's text about a product and where it lies: the database's, else the file's — the order the site
 * reads them in (`src/data/catalog.ts`).
 */
export async function readText(handle: string): Promise<AdminContent> {
  const stored = await contentOf(await getDb()).findOne({ _id: handle });
  if (stored) return { content: toContent(stored), source: "database" };
  const written = fileContent(handle);
  return written ? { content: written, source: "file" } : { content: null, source: null };
}

function toAdminVariant(variant: VariantDoc, product: ProductDoc, shelf = 0): AdminVariant {
  return {
    id: variant.id,
    sku: variant.sku,
    options: variant.options,
    group: optionsLabel(variant.options, [COLOR]),
    color: variant.options[COLOR] ?? null,
    image: variant.image,
    hex: variant.hex ?? null,
    available: variant.available,
    usd: variant.usd ?? null,
    formulaGel: typeof variant.usd === "number" ? toGel(variant.usd) : null,
    priceGel: variant.priceGel ?? null,
    discountPercent: isDiscount(variant.discountPercent) ? variant.discountPercent : null,
    regularGel: regularGel(variant),
    discount: discountOf(variant, product),
    gel: priceOf(variant, product)?.gel ?? null,
    hidden: Boolean(variant.hidden),
    deleted: Boolean(variant.deleted),
    gone: Boolean(variant.gone),
    manual: Boolean(variant.manual) || product.source === "manual",
    pending: variant.review === "pending",
    shelf,
  };
}

function summarize(doc: ProductDoc): AdminProductSummary {
  // What waits for the shop's word, or was turned down, is no variant of the shop's yet (`src/lib/admin/news.ts`).
  const kept = doc.variants.filter((variant) => !variant.deleted && !variant.review);
  const pending = doc.variants.filter((variant) => variant.review === "pending" && !variant.deleted && !variant.gone).length;
  const shown = isShown(doc) ? kept.filter((variant) => isShown(variant) && regularGel(variant) !== null) : [];
  // Prices are told of what is on sale; of a model that is not, of everything it has.
  const prices = (shown.length ? shown : kept).flatMap((variant) => priceOf(variant, doc)?.gel ?? []);
  const words = [doc.title, doc.handle, ...kept.flatMap((variant) => [variant.sku, ...Object.values(variant.options)])];
  return {
    handle: doc.handle,
    title: doc.title,
    kind: doc.kind,
    source: doc.source,
    image: (shown[0] ?? kept[0])?.image ?? null,
    variants: kept.length,
    shown: shown.length,
    minGel: prices.length ? Math.min(...prices) : null,
    maxGel: prices.length ? Math.max(...prices) : null,
    discountPercent: isDiscount(doc.discountPercent) ? doc.discountPercent : null,
    discounted: kept.filter((variant) => priceOf(variant, doc)?.discount).length,
    handPriced: kept.filter((variant) => variant.priceGel !== undefined && variant.usd !== undefined).length,
    hiddenVariants: kept.filter((variant) => variant.hidden).length,
    pending,
    hidden: Boolean(doc.hidden),
    deleted: Boolean(doc.deleted),
    gone: Boolean(doc.gone),
    search: [...new Set(words)].join(" ").toLowerCase(),
  };
}

/**
 * Every model of the shop as a row of the products list, in the catalogue's order. A new model of Owala's
 * that the shop has not taken in — or has turned down — is no row here: it has its own screen.
 */
export async function listProducts(): Promise<{ products: AdminProductSummary[]; syncedAt: string | null }> {
  const db = await getDb();
  const [docs, meta] = await Promise.all([
    productsOf(db).find({ review: { $exists: false } }, { projection: WITHOUT_GALLERIES }).sort({ position: 1, createdAt: 1 }).toArray(),
    metaOf(db).findOne({ _id: META_ID }, { projection: { syncedAt: 1 } }),
  ]);
  return { products: docs.map(summarize), syncedAt: meta?.syncedAt ?? null };
}

/** One model with all its variants, and the categories there are to put it in. Null where the handle names none. */
export async function getProduct(handle: string): Promise<{ product: AdminProduct; categories: AdminCategory[] } | null> {
  const db = await getDb();
  const [doc, meta, settings, stock, text] = await Promise.all([
    productsOf(db).findOne({ handle }, { projection: WITHOUT_GALLERIES }),
    metaOf(db).findOne({ _id: META_ID }, { projection: { categories: 1 } }),
    readSettings(db),
    readStock(db),
    readText(handle),
  ]);
  if (!doc) return null;

  const shelf = availabilityOf(stock.lots.values(), stock.uses);
  // What the shop turned down is not its variant; what still waits is listed, marked as waiting.
  const variants = doc.variants.filter((variant) => variant.review !== "rejected");
  const optionNames = [...new Set([...doc.optionOrder, ...doc.options.map((option) => option.name), ...variants.flatMap((variant) => Object.keys(variant.options))])];
  const optionValues = Object.fromEntries(
    optionNames.map((name) => [
      name,
      [...new Set([...(doc.options.find((option) => option.name === name)?.values ?? []), ...variants.flatMap((variant) => variant.options[name] ?? [])])],
    ]),
  );
  return {
    product: {
      handle: doc.handle,
      title: doc.title,
      kind: doc.kind,
      drinks: doc.drinks ?? null,
      source: doc.source,
      categories: placementOf(doc, meta?.categories),
      discountPercent: isDiscount(doc.discountPercent) ? doc.discountPercent : null,
      hidden: Boolean(doc.hidden),
      deleted: Boolean(doc.deleted),
      gone: Boolean(doc.gone),
      soldOut: doc.soldOut ?? null,
      showSoldOut: settings.showSoldOut,
      // The colour is asked for last, as the shop's pages show it last.
      optionNames: [...optionNames.filter((name) => name !== COLOR), ...optionNames.filter((name) => name === COLOR)],
      optionValues,
      variants: variants.map((variant) => toAdminVariant(variant, doc, shelf.get(variant.id)?.free ?? 0)),
      text,
    },
    categories: categoryList(meta?.categories),
  };
}

/** The categories a product added by hand can be put in. */
export async function listCategories(): Promise<AdminCategory[]> {
  const meta = await metaOf(await getDb()).findOne({ _id: META_ID }, { projection: { categories: 1 } });
  return categoryList(meta?.categories);
}

/**
 * Everything a sale or a purchase can be made of: every variant of the shop's that is neither deleted nor
 * gone from Owala — hidden ones included, which the shop can still sell by hand —, with the catalogue's
 * price of today and how many pieces of it the shop has free: on its shelf, and on their way.
 */
export async function listPickerItems(): Promise<PickerItem[]> {
  const db = await getDb();
  const [docs, stock] = await Promise.all([
    productsOf(db)
      .find({ deleted: { $ne: true }, gone: { $ne: true }, review: { $exists: false } }, { projection: WITHOUT_GALLERIES })
      .sort({ position: 1, createdAt: 1 })
      .toArray(),
    readStock(db),
  ]);
  const have = availabilityOf(stock.lots.values(), stock.uses);
  const none: Availability = { free: 0, coming: 0 };
  return docs.flatMap((doc) =>
    doc.variants
      .filter((variant) => !variant.deleted && !variant.gone && !variant.review)
      .map((variant) => ({
        handle: doc.handle,
        variantId: variant.id,
        sku: variant.sku,
        title: doc.title,
        label: optionsLabel(variant.options),
        image: variant.image,
        gel: priceOf(variant, doc)?.gel ?? null,
        usd: variant.usd ?? null,
        hidden: Boolean(doc.hidden || variant.hidden),
        available: variant.available,
        ...(have.get(variant.id) ?? none),
      })),
  );
}

// ── changing a model ─────────────────────────────────────────────────────────────────────────────────────

/** What every change carries: the product is another one than a sync may have read. */
const touched = (now = new Date()) => ({ $set: { updatedAt: now }, $inc: { rev: 1 } }) satisfies UpdateFilter<ProductDoc>;

/** Changes one product; false where the handle names none. */
async function change(handle: string, update: UpdateFilter<ProductDoc>, options?: { arrayFilters?: Document[] }): Promise<boolean> {
  const stamp = touched();
  const result = await productsOf(await getDb()).updateOne(
    { handle },
    { ...update, $set: { ...update.$set, ...stamp.$set }, $inc: stamp.$inc },
    options,
  );
  return result.matchedCount > 0;
}

export function setProductHidden(handle: string, hidden: boolean): Promise<boolean> {
  return change(handle, hidden ? { $set: { hidden: true } } : { $unset: { hidden: "" } });
}

/** A discount on every variant of the model that has none of its own; null takes it away. */
export function setProductDiscount(handle: string, percent: number | null): Promise<boolean> {
  return change(handle, percent === null ? { $unset: { discountPercent: "" } } : { $set: { discountPercent: percent } });
}

/**
 * The model's own rule for its variants that are out of stock — shown as sold out, or not shown at all;
 * null leaves it to the shop's setting again.
 */
export function setSoldOutRule(handle: string, rule: SoldOutRule | null): Promise<boolean> {
  return change(handle, rule === null ? { $unset: { soldOut: "" } } : { $set: { soldOut: rule } });
}

/**
 * Deletes a model. One the shop added by hand, or one Owala no longer has, is gone for good. One that Owala
 * still sells is kept and marked as deleted: the next sync would otherwise bring it straight back.
 */
export async function removeProduct(handle: string): Promise<"removed" | "marked" | null> {
  const products = productsOf(await getDb());
  const removed = await products.deleteOne({ handle, $or: [{ source: "manual" }, { gone: true }] });
  if (removed.deletedCount > 0) return "removed";
  return (await change(handle, { $set: { deleted: true } })) ? "marked" : null;
}

export function restoreProduct(handle: string): Promise<boolean> {
  return change(handle, { $unset: { deleted: "" } });
}

/**
 * Takes a model of Owala's over: from now on it is the shop's own, and the sync leaves all of it alone. For
 * what Owala stopped selling and the shop goes on selling. It keeps the categories Owala had it in. Nothing
 * of the shop's own is "gone from Owala": the colours Owala had dropped before become hidden ones, for the
 * shop to show again or delete.
 */
export async function detachProduct(handle: string): Promise<boolean> {
  const db = await getDb();
  const meta = await metaOf(db).findOne({ _id: META_ID }, { projection: { categories: 1 } });
  const categories = (meta?.categories ?? []).filter((category) => category.products.includes(handle)).map((category) => category.handle);
  const result = await productsOf(db).updateOne({ handle, source: "owala" }, [
    {
      $set: {
        source: "manual",
        categories: { $setUnion: [{ $ifNull: ["$categories", []] }, categories] },
        variants: {
          $map: {
            input: "$variants",
            in: { $mergeObjects: ["$$this", { manual: true }, { $cond: [{ $eq: ["$$this.gone", true] }, { hidden: true }, {}] }] },
          },
        },
        position: MANUAL_POSITION,
        rev: { $add: ["$rev", 1] },
        updatedAt: new Date(),
      },
    },
    { $unset: ["gone", "variants.gone"] },
  ]);
  return result.matchedCount > 0;
}

/** The name, the kind and the categories of a model the shop added by hand. */
export async function updateProductDetails(handle: string, input: ProductInput): Promise<boolean> {
  const result = await productsOf(await getDb()).updateOne(
    { handle, source: "manual" },
    {
      $set: { title: input.title, kind: input.kind, categories: input.categories, updatedAt: new Date(), ...(input.drinks && { drinks: input.drinks }) },
      ...(!input.drinks && { $unset: { drinks: "" } }),
      $inc: { rev: 1 },
    },
  );
  return result.matchedCount > 0;
}

// ── changing variants ────────────────────────────────────────────────────────────────────────────────────

/**
 * Sets a price, a discount or "hidden" on the chosen variants of a model, in one step. A price is only
 * taken away from a variant that has Owala's dollar price to fall back on; stock is only set on a variant
 * added by hand — Owala's follows the sync.
 */
export function patchVariants(handle: string, ids: string[], patch: VariantPatch): Promise<boolean> {
  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  const filters: Document[] = [{ "chosen.id": { $in: ids } }];

  if (typeof patch.priceGel === "number") set["variants.$[chosen].priceGel"] = patch.priceGel;
  if (patch.priceGel === null) {
    unset["variants.$[priced].priceGel"] = "";
    filters.push({ "priced.id": { $in: ids }, "priced.usd": { $exists: true } });
  }
  if (typeof patch.discountPercent === "number") set["variants.$[chosen].discountPercent"] = patch.discountPercent;
  if (patch.discountPercent === null) unset["variants.$[chosen].discountPercent"] = "";
  if (patch.hidden === true) set["variants.$[chosen].hidden"] = true;
  if (patch.hidden === false) unset["variants.$[chosen].hidden"] = "";
  if (typeof patch.available === "boolean") {
    set["variants.$[own].available"] = patch.available;
    filters.push({ "own.id": { $in: ids }, "own.manual": true });
  }

  // A filter that no path of the update names is an error to MongoDB.
  const named = (filter: Document) => {
    const identifier = Object.keys(filter)[0].split(".")[0];
    return [...Object.keys(set), ...Object.keys(unset)].some((path) => path.includes(`$[${identifier}]`));
  };
  return change(handle, { $set: set, ...(Object.keys(unset).length > 0 && { $unset: unset }) }, { arrayFilters: filters.filter(named) });
}

/**
 * Deletes the chosen variants, by the rule of `removeProduct`: what the shop added by hand or Owala no longer
 * has is taken out; what Owala still sells stays, marked as deleted. One step in the database.
 */
export async function removeVariants(handle: string, ids: string[]): Promise<boolean> {
  const chosen = { $in: ["$$this.id", ids] };
  const forGood = { $or: [{ $eq: ["$source", "manual"] }, { $eq: ["$$this.manual", true] }, { $eq: ["$$this.gone", true] }] };
  const result = await productsOf(await getDb()).updateOne({ handle }, [
    {
      $set: {
        variants: {
          $map: {
            input: { $filter: { input: "$variants", cond: { $not: { $and: [chosen, forGood] } } } },
            in: { $cond: [chosen, { $mergeObjects: ["$$this", { deleted: true }] }, "$$this"] },
          },
        },
        rev: { $add: ["$rev", 1] },
        updatedAt: new Date(),
      },
    },
  ]);
  return result.matchedCount > 0;
}

export function restoreVariants(handle: string, ids: string[]): Promise<boolean> {
  return change(handle, { $unset: { "variants.$[chosen].deleted": "" } }, { arrayFilters: [{ "chosen.id": { $in: ids } }] });
}

/** Takes the chosen variants of Owala's over — see `detachProduct`: what Owala dropped stays on sale as the shop's own. */
export function detachVariants(handle: string, ids: string[]): Promise<boolean> {
  return change(
    handle,
    { $set: { "variants.$[chosen].manual": true }, $unset: { "variants.$[chosen].gone": "" } },
    { arrayFilters: [{ "chosen.id": { $in: ids } }] },
  );
}

// ── what the shop adds by hand ───────────────────────────────────────────────────────────────────────────

/** A variant's options with the names in the order the shop's pages ask for them, and nothing empty. */
function orderedOptions(options: Selection, names: readonly string[] = OPTION_NAMES): Selection {
  const ordered: Selection = {};
  for (const name of [...names, ...Object.keys(options)]) {
    if (options[name] && !(name in ordered)) ordered[name] = options[name];
  }
  return ordered;
}

/** Whether some other variant of the catalogue already bears a code. */
async function codeTaken(sku: string, exceptId?: string): Promise<boolean> {
  const match = exceptId ? { sku, id: { $ne: exceptId } } : { sku };
  return (await productsOf(await getDb()).countDocuments({ variants: { $elemMatch: match } }, { limit: 1 })) > 0;
}

/** A code for a variant the shop gave none: "M" and five digits, which no other variant has. */
async function freshCode(): Promise<string> {
  for (;;) {
    const code = `M${String(randomInt(100_000)).padStart(5, "0")}`;
    if (!(await codeTaken(code))) return code;
  }
}

/** Why a variant could not be stored, in words for the form. */
export type VariantProblem = "codeTaken" | "notFound";

async function toVariantDoc(input: VariantInput, names?: readonly string[], id?: string): Promise<VariantDoc | VariantProblem> {
  if (input.sku && (await codeTaken(input.sku, id))) return "codeTaken";
  return {
    id: id ?? `m-${randomBytes(6).toString("hex")}`,
    sku: input.sku || (await freshCode()),
    options: orderedOptions(input.options, names),
    available: input.available,
    image: input.image,
    ...(input.hex && { hex: input.hex }),
    ...(input.priceGel !== null && { priceGel: input.priceGel }),
    manual: true,
  };
}

/**
 * Adds a product of the shop's own, with its first variant. Its address is made of `handle`; where that one
 * is taken, a number is added to it. Returns the handle it got.
 */
export async function createProduct(handle: string, input: ProductInput, first: VariantInput): Promise<{ handle: string } | VariantProblem> {
  const variant = await toVariantDoc(first);
  if (typeof variant === "string") return variant;

  const products = productsOf(await getDb());
  const now = new Date();
  for (let attempt = 1; ; attempt++) {
    const candidate = attempt === 1 ? handle : `${handle}-${attempt}`;
    try {
      await products.insertOne({
        handle: candidate,
        source: "manual",
        title: input.title,
        kind: input.kind,
        ...(input.drinks && { drinks: input.drinks }),
        // Told from its variants when the site reads it (`toSiteProduct`): nothing to keep in step by hand.
        optionOrder: [],
        options: [],
        variants: [variant],
        categories: input.categories,
        position: MANUAL_POSITION,
        rev: 0,
        createdAt: now,
        updatedAt: now,
      });
      return { handle: candidate };
    } catch (error) {
      if (!isDuplicateKey(error) || attempt >= 20) throw error;
    }
  }
}

/** Adds a variant of the shop's own to a model — its own or one of Owala's. */
export async function addVariant(handle: string, input: VariantInput, names?: readonly string[]): Promise<{ id: string } | VariantProblem> {
  const variant = await toVariantDoc(input, names);
  if (typeof variant === "string") return variant;
  return (await change(handle, { $push: { variants: variant } })) ? { id: variant.id } : "notFound";
}

/** Rewrites a variant the shop added by hand. One of Owala's is not touched: its facts are the sync's. */
export async function updateVariant(handle: string, id: string, input: VariantInput, names?: readonly string[]): Promise<{ id: string } | VariantProblem> {
  const variant = await toVariantDoc(input, names, id);
  if (typeof variant === "string") return variant;
  const { hex, priceGel, ...fields } = variant;
  const path = (field: string) => `variants.$[own].${field}`;
  const result = await productsOf(await getDb()).updateOne(
    { handle, variants: { $elemMatch: { id, manual: true } } },
    {
      $set: {
        ...Object.fromEntries(Object.entries({ ...fields, ...(hex && { hex }), ...(priceGel !== undefined && { priceGel }) }).map(([field, value]) => [path(field), value])),
        updatedAt: new Date(),
      },
      // A tint may be taken away. A price may only where Owala's dollar price stands behind it — a variant
      // taken over from Owala goes back to the formula; one that never had a dollar price keeps the price it has.
      ...((!hex || priceGel === undefined) && {
        $unset: { ...(!hex && { [path("hex")]: "" }), ...(priceGel === undefined && { "variants.$[priced].priceGel": "" }) },
      }),
      $inc: { rev: 1 },
    },
    {
      arrayFilters: [
        { "own.id": id, "own.manual": true },
        ...(priceGel === undefined ? [{ "priced.id": id, "priced.manual": true, "priced.usd": { $exists: true } }] : []),
      ],
    },
  );
  return result.matchedCount > 0 ? { id } : "notFound";
}
