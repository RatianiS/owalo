import { COLOR, type Category, type Drinks, type LinkedRow, type Product, type ProductKind, type ProductOption, type Selection, type Variant } from "./catalog";
import { MAX_DISCOUNT_PERCENT, discounted, toGel } from "./pricing";

// The catalogue as it lies in MongoDB, and the rules that turn it into what the site shows.
//
// A product document holds two kinds of fields, and the two never mix:
//
// - Owala's facts — name, options, photos, stock, the dollar price. `npm run sync:catalog` rewrites them
//   from owalalife.com every time it runs (`scripts/lib/catalog-merge.mjs`).
// - The shop's decisions — a price in lari, a discount, hidden, deleted. They are set in the admin panel
//   and the sync never touches them. A product the shop added by hand (`source: "manual"`) is the shop's
//   in full: the sync leaves all of it alone.
//
// Nothing here talks to the database, so the browser's side of the admin panel can use the types and rules too.

/** Mirrored from owalalife.com by the sync, or added by hand in the admin panel. */
export type CatalogSource = "owala" | "manual";

/** One buyable combination of options, as stored inside its product. */
export type VariantDoc = {
  // — Owala's facts (the shop's own, for a variant it added by hand) —
  /** Owala's variant id; "m-…" for a variant added by hand. Unique in the whole catalogue. */
  id: string;
  sku: string;
  options: Selection;
  /** Owala's regular price in USD. A variant added by hand has none: its price is `priceGel`. */
  usd?: number;
  available: boolean;
  /** Main photo: a path below the image CDN folder, or a full address (see `lib/images.ts`). */
  image: string;
  gallery?: string[];
  hex?: string;
  button?: string;
  buttonText?: string;
  pattern?: boolean;
  lastChance?: boolean;

  // — the shop's decisions: never written by the sync —
  /** The regular price in lari, set by hand. Without it the price is what `usd` comes to (`toGel`). */
  priceGel?: number;
  /** A discount on this variant in per cent; it wins over the product's. */
  discountPercent?: number;
  /** Kept in the catalogue, not shown on the site. */
  hidden?: boolean;
  /** Deleted in the admin panel. Kept as a mark, so that the next sync does not bring the variant back. */
  deleted?: boolean;
  /** Added by hand to a product of Owala's: the sync leaves it alone. */
  manual?: boolean;

  // — the sync's own note —
  /** owalalife.com no longer has it. Not shown on the site; nothing of it is thrown away. */
  gone?: boolean;
};

/** A model with its variants: one document of the `products` collection. */
export type ProductDoc = {
  /** Also the URL: /products/<handle>. Unique. */
  handle: string;
  source: CatalogSource;

  // — Owala's facts (the shop's own, for a product it added by hand) —
  title: string;
  kind: ProductKind;
  optionOrder: string[];
  options: ProductOption[];
  linked?: LinkedRow[];
  guide?: string;
  variants: VariantDoc[];

  // — the shop's decisions: never written by the sync —
  /** A discount on every variant that has none of its own, in per cent. */
  discountPercent?: number;
  hidden?: boolean;
  /** Deleted in the admin panel; see `VariantDoc.deleted`. */
  deleted?: boolean;
  /** For a product added by hand: the categories whose pages list it, and what it is for. */
  categories?: string[];
  drinks?: Drinks;

  // — bookkeeping —
  /** owalalife.com no longer has it; see `VariantDoc.gone`. */
  gone?: boolean;
  /** Its place in the catalogue: Owala's own order, then what was added by hand. */
  position: number;
  /** Goes up with every change. The sync writes a product only if nobody changed it since the sync read it. */
  rev: number;
  createdAt: Date;
  updatedAt: Date;
  /** When the sync last saw it at owalalife.com. */
  syncedAt?: Date;
};

/** Owala's menu, as the sync found it: the one document of the `catalog` collection. */
export type CatalogMeta = {
  source: string;
  /** Date of the last sync, YYYY-MM-DD. */
  syncedAt: string;
  imageBase: string;
  categories: Category[];
  /** Handles of what sells best at Owala, best first. */
  bestSellers: string[];
};

/** Where a product added by hand stands: after everything of Owala's, oldest first. */
export const MANUAL_POSITION = 1_000_000;

/** Whether a number is a discount the shop can give: whole per cents from 1 to `MAX_DISCOUNT_PERCENT`. */
export function isDiscount(percent: unknown): percent is number {
  return typeof percent === "number" && Number.isInteger(percent) && percent >= 1 && percent <= MAX_DISCOUNT_PERCENT;
}

/** A variant's regular price in lari: the one set by hand, else what Owala's dollar price comes to. Null where it has neither. */
export function regularGel(variant: Pick<VariantDoc, "priceGel" | "usd">): number | null {
  if (typeof variant.priceGel === "number") return variant.priceGel;
  return typeof variant.usd === "number" ? toGel(variant.usd) : null;
}

/** The discount on a variant in per cent — its own, else its product's —, or 0 for none. */
export function discountOf(variant: Pick<VariantDoc, "discountPercent">, product: Pick<ProductDoc, "discountPercent">): number {
  if (isDiscount(variant.discountPercent)) return variant.discountPercent;
  return isDiscount(product.discountPercent) ? product.discountPercent : 0;
}

/** What a variant costs: `gel` is what is paid; with a discount, `wasGel` is the price it replaces. */
export type VariantPrice = { gel: number; wasGel?: number; discount?: number };

export function priceOf(
  variant: Pick<VariantDoc, "priceGel" | "usd" | "discountPercent">,
  product: Pick<ProductDoc, "discountPercent">,
): VariantPrice | null {
  const regular = regularGel(variant);
  if (regular === null) return null;
  const discount = discountOf(variant, product);
  const gel = discount ? discounted(regular, discount) : regular;
  // A discount too small to take a lari off is none to show.
  return gel < regular ? { gel, wasGel: regular, discount } : { gel: regular };
}

/** Whether the site shows a variant: neither hidden nor deleted by the shop, and still at Owala. */
export function isShown(entry: { hidden?: boolean; deleted?: boolean; gone?: boolean }): boolean {
  return !entry.hidden && !entry.deleted && !entry.gone;
}

/** The option rows of a product for the variants the site shows: Owala's values in Owala's order, then any a variant added by hand brought along. */
function shownOptions(doc: Pick<ProductDoc, "options">, variants: Pick<VariantDoc, "options">[]): ProductOption[] {
  const used = new Map<string, Set<string>>();
  for (const variant of variants) {
    for (const [name, value] of Object.entries(variant.options)) {
      if (!used.has(name)) used.set(name, new Set());
      used.get(name)?.add(value);
    }
  }
  const options: ProductOption[] = [];
  for (const option of doc.options) {
    const values = used.get(option.name);
    if (!values) continue;
    used.delete(option.name);
    // A value none of the shown variants has would be a choice that leads nowhere.
    options.push({
      name: option.name,
      values: [...option.values.filter((value) => values.has(value)), ...[...values].filter((value) => !option.values.includes(value))],
    });
  }
  for (const [name, values] of used) options.push({ name, values: [...values] });
  return options;
}

function toSiteVariant(variant: VariantDoc, price: VariantPrice): Variant {
  return {
    id: variant.id,
    sku: variant.sku,
    options: variant.options,
    ...(typeof variant.usd === "number" && { usd: variant.usd }),
    ...price,
    available: variant.available,
    image: variant.image,
    ...(variant.gallery?.length && { gallery: variant.gallery }),
    ...(variant.hex && { hex: variant.hex }),
    ...(variant.button && { button: variant.button }),
    ...(variant.buttonText && { buttonText: variant.buttonText }),
    ...(variant.pattern && { pattern: true }),
    ...(variant.lastChance && { lastChance: true }),
  };
}

/** A product as the site shows it — or null for one it does not show: hidden, deleted, gone, or left with no variant to show. */
export function toSiteProduct(doc: ProductDoc): Product | null {
  if (!isShown(doc)) return null;
  const variants: Variant[] = [];
  const shown: VariantDoc[] = [];
  for (const variant of doc.variants) {
    const price = isShown(variant) ? priceOf(variant, doc) : null;
    if (!price) continue;
    shown.push(variant);
    variants.push(toSiteVariant(variant, price));
  }
  if (variants.length === 0) return null;

  const options = shownOptions(doc, shown);
  const names = options.map((option) => option.name);
  const ordered = doc.optionOrder.filter((name) => names.includes(name));
  return {
    handle: doc.handle,
    title: doc.title,
    kind: doc.kind,
    ...(doc.drinks && { drinks: doc.drinks }),
    optionOrder: [...ordered, ...names.filter((name) => name !== COLOR && !ordered.includes(name))],
    options,
    ...(doc.linked?.length && { linked: doc.linked }),
    ...(doc.guide && { guide: doc.guide }),
    variants,
  };
}

/** The catalogue the site shows: plain data, ready to be cached and handed to pages. */
export type SiteCatalog = {
  /** Date of the last sync, YYYY-MM-DD; empty while the database has no catalogue. */
  syncedAt: string;
  categories: Category[];
  bestSellers: string[];
  products: Product[];
};

/**
 * What the site shows of the documents in the database. Whatever points at a product that is not shown —
 * a category's list, the best sellers, a row that switches between two products — lets go of it. A product
 * added by hand joins the categories it names, after Owala's own.
 */
export function siteCatalog(docs: ProductDoc[], meta: CatalogMeta | null): SiteCatalog {
  const inOrder = [...docs].sort((a, b) => a.position - b.position || a.createdAt.getTime() - b.createdAt.getTime());
  const products = inOrder.flatMap((doc) => toSiteProduct(doc) ?? []);
  const shown = new Set(products.map((product) => product.handle));

  for (const product of products) {
    if (!product.linked) continue;
    const rows = product.linked
      .map((row) => ({ ...row, products: row.products.filter((item) => shown.has(item.handle)) }))
      .filter((row) => row.products.length > 1);
    if (rows.length) product.linked = rows;
    else delete product.linked;
  }

  const byHand = inOrder.filter((doc) => shown.has(doc.handle) && doc.categories?.length);
  const categories = (meta?.categories ?? [])
    .map((category) => {
      const listed = category.products.filter((handle) => shown.has(handle));
      const added = byHand
        .filter((doc) => doc.categories?.includes(category.handle) && !listed.includes(doc.handle))
        .map((doc) => doc.handle);
      return { ...category, products: [...listed, ...added] };
    })
    .filter((category) => category.products.length > 0);

  return {
    syncedAt: meta?.syncedAt ?? "",
    categories,
    bestSellers: (meta?.bestSellers ?? []).filter((handle) => shown.has(handle)),
    products,
  };
}
