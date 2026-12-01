import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import {
  ALL,
  BEST_SELLERS,
  LAST_CHANCE,
  shopItems,
  summarize,
  type Category,
  type Product,
  type ProductSummary,
  type ShopItem,
  type Variant,
} from "@/lib/catalog";
import type { Locale } from "@/i18n/config";
import { readSiteCatalog } from "@/lib/catalog-db";
import type { SiteCatalog } from "@/lib/catalog-docs";
import { localize, type LocalContent, type ProductContent } from "@/lib/content";
import { fileContent } from "./content";

/**
 * The catalogue: what the shop sells — drinkware, bags and accessories. It lives in MongoDB: what
 * owalalife.com (US) sells, mirrored there by `npm run sync:catalog`, with the shop's own prices,
 * discounts and products, set in the admin panel, on top (see `src/lib/catalog-docs.ts`).
 *
 * With it come the shop's texts about its products: the ones the database has, and behind them the ones of
 * the file the site is built with (`src/data/product-content.json`).
 *
 * For server code only (pages, route handlers). Client components get the one product or the cards they
 * need as props; the helpers they share live in `@/lib/catalog`.
 */
export type Catalog = {
  products: Product[];
  /** Date of the last sync, YYYY-MM-DD. */
  syncedAt: string;
  /** Owala's categories in the order of its menu: FreeSip® Family, Tumblers, Kids' Products, Special Edition, Bags, Accessories. */
  categories: Category[];
  /** The collections of the main navigation: the categories, then the two lists of colours. */
  collectionHandles: string[];
  /** Every collection the site has a page for: those, and the best sellers, which the menus name on the side. */
  collectionPages: string[];
  /** Every colour of everything — the cards of the "all products" page. */
  allItems: ShopItem[];
  /** The colours Owala is phasing out. */
  lastChanceItems: ShopItem[];
  /** Every model once, in the catalogue's order. */
  allModels: ProductSummary[];
  /** What sells best at Owala, best first — as far as the catalogue has it. */
  bestSellers: ProductSummary[];
  /** The models a special edition can be made of: every piece of drinkware that is not itself a collection of other models' colours. */
  standardModels: Product[];
  getProduct(handle: string): Product | undefined;
  getCategory(handle: string): Category | undefined;
  /** The models of a category as tiles, in the menu's order. */
  categoryModels(category: Category): ProductSummary[];
  /** The categories a model sits in — FreeSip® Tumbler is both a FreeSip and a tumbler. */
  categoriesOf(handle: string): Category[];
  /** Looks a variant up by product handle and SKU — how carts and orders refer to it. */
  findVariant(handle: string, sku: string): { product: Product; variant: Variant } | undefined;
  /**
   * What the shop says about a product, in the page's language: the text the database has for it, else the
   * file's; null where neither has one — the product is then shown without its texts.
   */
  getContent(handle: string, locale: Locale): LocalContent | null;
  /** The one line that describes a product, where one has been written. */
  taglineOf(handle: string, locale: Locale): string | null;
};

/** What the pages make of the catalogue's data: the lists and look-ups they share. */
function build({ products, categories, bestSellers, syncedAt, content }: SiteCatalog): Catalog {
  // The database first, the file behind it. `Object.hasOwn`: a handle that is "constructor" names no text.
  const textOf = (handle: string): ProductContent | null => (Object.hasOwn(content, handle) ? content[handle] : fileContent(handle));
  const byHandle = new Map(products.map((product) => [product.handle, product]));
  const summaries = new Map(products.map((product) => [product.handle, summarize(product)]));
  const allItems = shopItems(products);
  const handles = categories.map((category) => category.handle);
  const specialEditions = categories.find((category) => category.handle === "special-edition")?.products ?? [];

  return {
    products,
    syncedAt,
    categories,
    collectionHandles: [...handles, LAST_CHANCE, ALL],
    collectionPages: [...handles, BEST_SELLERS, LAST_CHANCE, ALL],
    allItems,
    lastChanceItems: allItems.filter((item) => item.lastChance),
    allModels: [...summaries.values()],
    bestSellers: bestSellers.flatMap((handle) => summaries.get(handle) ?? []),
    standardModels: products.filter((product) => product.kind === "drinkware" && !specialEditions.includes(product.handle)),
    getProduct: (handle) => byHandle.get(handle),
    getCategory: (handle) => categories.find((category) => category.handle === handle),
    categoryModels: (category) => category.products.flatMap((handle) => summaries.get(handle) ?? []),
    categoriesOf: (handle) => categories.filter((category) => category.products.includes(handle)),
    findVariant: (handle, sku) => {
      const product = byHandle.get(handle);
      const variant = product?.variants.find((candidate) => candidate.sku === sku);
      return product && variant ? { product, variant } : undefined;
    },
    getContent: (handle, locale) => {
      const text = textOf(handle);
      return text ? localize(text, locale) : null;
    },
    taglineOf: (handle, locale) => textOf(handle)?.tagline[locale] ?? null,
  };
}

/** Everything the site keeps of the catalogue carries this tag; `revalidateTag` drops it all at once. */
export const CATALOG_TAG = "catalog";

/**
 * How long the site trusts what it read, in seconds. A change made in the admin panel does not wait for
 * this: it drops the tag (`refreshCatalog` in `src/lib/admin/revalidate.ts`). The clock is for what changes
 * the database from outside the site — the sync script, a hand in Atlas.
 */
const TRUSTED_FOR = 600;

/**
 * The database is far away (a quarter of a second per question), so the catalogue is read once and kept in
 * Next.js' data cache — shared by every page and, on a host with several instances, by all of them. The
 * name of the database is part of the key: a server pointed at the test database must never be answered
 * with the live one's catalogue.
 */
const readCatalog = unstable_cache(readSiteCatalog, ["site-catalog", process.env.MONGODB_DB?.trim() || "default"], {
  tags: [CATALOG_TAG],
  revalidate: TRUSTED_FOR,
});

/** The catalogue, built once for each page that is rendered. */
export const getCatalog = cache(async (): Promise<Catalog> => build(await readCatalog()));
