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
import data from "./owala-catalog.json";

/**
 * The catalogue: what owalalife.com (US) sells — drinkware, bags and
 * accessories —, mirrored by `npm run sync:catalog` into `owala-catalog.json`:
 * the categories, their models, option rows, colours, photos and regular prices
 * in USD.
 *
 * Import this from server code only (pages, route handlers). Client components
 * get the one product or the cards they need as props; the helpers they share
 * live in `@/lib/catalog`.
 */
type CatalogFile = {
  source: string;
  /** Date of the last sync, YYYY-MM-DD. */
  syncedAt: string;
  imageBase: string;
  categories: Category[];
  /** Handles of what sells best at Owala, best first. */
  bestSellers: string[];
  products: Product[];
};

const file = data as unknown as CatalogFile;

export const products: Product[] = file.products;
export const syncedAt = file.syncedAt;

/**
 * Owala's categories in the order of its menu: FreeSip® Family, Tumblers, Kids'
 * Products, Special Edition, Bags, Accessories.
 */
export const categories: Category[] = file.categories;

/** The collections of the main navigation: the categories, then the two lists of colours. */
export const collectionHandles: string[] = [...categories.map((category) => category.handle), LAST_CHANCE, ALL];

/** Every collection the site has a page for: those, and the best sellers, which the menus name on the side. */
export const collectionPages: string[] = [...categories.map((category) => category.handle), BEST_SELLERS, LAST_CHANCE, ALL];

const summaries = new Map(products.map((product) => [product.handle, summarize(product)]));

/** Every colour of everything — the cards of the "all products" page. */
export const allItems: ShopItem[] = shopItems(products);

/** The colours Owala is phasing out. */
export const lastChanceItems: ShopItem[] = allItems.filter((item) => item.lastChance);

export function getProduct(handle: string): Product | undefined {
  return products.find((product) => product.handle === handle);
}

export function getCategory(handle: string): Category | undefined {
  return categories.find((category) => category.handle === handle);
}

/** The models of a category as tiles, in the menu's order. */
export function categoryModels(category: Category): ProductSummary[] {
  return category.products.flatMap((handle) => summaries.get(handle) ?? []);
}

/** Every model once, in the order the menu first names it. */
export const allModels: ProductSummary[] = [...summaries.values()];

/** What sells best at Owala, best first — as far as the catalogue has it. */
export const bestSellers: ProductSummary[] = file.bestSellers.flatMap((handle) => summaries.get(handle) ?? []);

/**
 * The models a special edition can be made of: every piece of drinkware that
 * is not itself a collection of other models' colours.
 */
export const standardModels: Product[] = products.filter(
  (product) => product.kind === "drinkware" && !getCategory("special-edition")?.products.includes(product.handle),
);

/** The categories a model sits in — FreeSip® Tumbler is both a FreeSip and a tumbler. */
export function categoriesOf(handle: string): Category[] {
  return categories.filter((category) => category.products.includes(handle));
}

/** Looks a variant up by product handle and SKU — how carts and orders refer to it. */
export function findVariant(handle: string, sku: string): { product: Product; variant: Variant } | undefined {
  const product = getProduct(handle);
  const variant = product?.variants.find((candidate) => candidate.sku === sku);
  return product && variant ? { product, variant } : undefined;
}
