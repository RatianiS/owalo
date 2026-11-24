import type { Messages } from "@/i18n/messages";
import { millilitres, optionValueLabel } from "@/i18n/options";
import { DRINKS, type Drinks, type ShopItem } from "@/lib/catalog";

// What narrows the product grid down, and how the address spells it. The names
// in the address are a contract with the rest of the site: the header's search
// arrives as ?q=…, a category page links to ?category=….

export const PARAM = {
  query: "q",
  category: "category",
  drinks: "drinks",
  models: "model",
  sizes: "size",
  sort: "sort",
  patterns: "patterns",
  inStock: "stock",
} as const;

/** How the address spells the two kinds of drinks. */
const DRINK_WORDS: Record<Drinks, string> = { cold: "cold", hotCold: "hot-cold" };

/** The orders a visitor can ask for; without one the cards keep the catalogue's. */
export const SORTS = ["price-asc", "price-desc"] as const;
export type Sort = (typeof SORTS)[number];

export type Filters = {
  /** Search text, as typed. */
  query: string;
  /** A category's handle; empty for every category. */
  category: string;
  /** Bottles for cold drinks or mugs for hot and cold ones; null for both. */
  drinks: Drinks | null;
  /** Product handles; none for every model. */
  models: string[];
  /** Volumes as Owala writes them ("24oz"); none for every size. */
  sizes: string[];
  sort: Sort | null;
  /** Printed designs only. */
  patterns: boolean;
  /** Hide what is sold out. */
  inStock: boolean;
};

/** A category as the grid needs it: its name in the page's language and the handles of its models. */
export type FilterCategory = { handle: string; name: string; products: string[] };

/** A model as the grid needs it: its name, and the options — beyond colour and size — it offers a choice of. */
export type GridModel = { handle: string; title: string; choices: string[] };

/** What "clear all" takes away: everything but the search and the order. */
export const NO_FILTERS = {
  category: "",
  drinks: null,
  models: [],
  sizes: [],
  patterns: false,
  inStock: false,
} satisfies Partial<Filters>;

/** "24oz,32oz" → ["24oz", "32oz"]. */
function list(value: string | null): string[] {
  const parts = (value ?? "").split(",").map((part) => part.trim());
  return [...new Set(parts.filter(Boolean))];
}

export function readFilters(params: URLSearchParams): Filters {
  const sort = params.get(PARAM.sort);
  const drinks = params.get(PARAM.drinks);
  return {
    query: (params.get(PARAM.query) ?? "").trim(),
    category: params.get(PARAM.category) ?? "",
    drinks: DRINKS.find((kind) => DRINK_WORDS[kind] === drinks) ?? null,
    models: list(params.get(PARAM.models)),
    sizes: list(params.get(PARAM.sizes)),
    sort: SORTS.find((known) => known === sort) ?? null,
    patterns: params.get(PARAM.patterns) === "1",
    inStock: params.get(PARAM.inStock) === "1",
  };
}

/**
 * The query string that holds `filters` — always spelt the same way, so that
 * one state of the grid has one address. Whatever else `current` holds stays.
 */
export function filtersQuery(filters: Filters, current: URLSearchParams): string {
  const params = new URLSearchParams(current);
  const values: [string, string][] = [
    [PARAM.query, filters.query],
    [PARAM.category, filters.category],
    [PARAM.drinks, filters.drinks ? DRINK_WORDS[filters.drinks] : ""],
    [PARAM.models, filters.models.join(",")],
    [PARAM.sizes, filters.sizes.join(",")],
    [PARAM.sort, filters.sort ?? ""],
    [PARAM.patterns, filters.patterns ? "1" : ""],
    [PARAM.inStock, filters.inStock ? "1" : ""],
  ];
  for (const [name] of values) params.delete(name);
  for (const [name, value] of values) if (value) params.append(name, value);
  // A comma needs no escaping in a query; left as it is, a shared link can be read.
  return params.toString().replace(/%2C/g, ",");
}

/** Lower case, and without the signs nobody types when looking for a name: "Kids' FreeSip®" → "kids freesip". */
function plain(text: string): string {
  return text.toLowerCase().replace(/[®™'’]/g, "");
}

/**
 * Everything a search can find a card by: model, code, colour, size and the
 * other options — as Owala names them and as the card shows them in the page's
 * language, millilitres included.
 */
export function searchText(item: ShopItem, messages: Messages): string {
  const values = Object.values(item.options);
  const shown = values.map((value) => optionValueLabel(value, messages));
  const ml = item.size && item.oz !== null ? millilitres(item.size, messages) : null;
  return plain([item.title, item.sku, ...values, ...shown, ml].join(" "));
}

/**
 * The cards that pass the filters, in the order asked for. A search finds a
 * card when each of its words appears somewhere in the card's `text`.
 */
export function applyFilters(
  items: ShopItem[],
  filters: Filters,
  categories: FilterCategory[],
  text: (item: ShopItem) => string,
): ShopItem[] {
  const words = plain(filters.query).split(/\s+/).filter(Boolean);
  // A category the catalogue does not know holds nothing.
  const inCategory = filters.category
    ? new Set(categories.find((category) => category.handle === filters.category)?.products)
    : null;

  const found = items.filter(
    (item) =>
      (!inCategory || inCategory.has(item.handle)) &&
      (!filters.drinks || item.drinks === filters.drinks) &&
      (filters.models.length === 0 || filters.models.includes(item.handle)) &&
      // A size is a bottle's or a mug's volume here: the "24oz" of a spare straw is no bottle of 24 ounces.
      (filters.sizes.length === 0 ||
        (item.size !== null && item.kind === "drinkware" && filters.sizes.includes(item.size))) &&
      (!filters.patterns || !!item.pattern) &&
      (!filters.inStock || item.available) &&
      words.every((word) => text(item).includes(word)),
  );
  if (!filters.sort) return found;

  // Sorting keeps equals in place: cards of one price stay in the catalogue's order, whichever way it runs.
  const direction = filters.sort === "price-asc" ? 1 : -1;
  return [...found].sort((a, b) => (a.gel - b.gel) * direction);
}
