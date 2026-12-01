import { parseOz } from "./volume";

// Types and pure helpers for the catalogue as the site shows it. Nothing here
// reads the catalogue itself, so client components can use it without pulling
// every product into the browser — the catalogue lives in MongoDB and is read
// in `src/data/catalog.ts`.

/** Option name → chosen value, e.g. `{ Color: "Denim", Size: "24oz" }`. Names and values are Owala's own. */
export type Selection = Record<string, string>;

/** One buyable combination of options — a colour in a size (and material). */
export type Variant = {
  /** Owala's variant id. */
  id: string;
  sku: string;
  options: Selection;
  /** Owala's regular price in USD; sale prices are left out on purpose. None for what the shop added by hand. */
  usd?: number;
  /** The shop's price in lari — what a visitor pays: the price after the discount, where there is one. */
  gel: number;
  /** The price before the discount, shown crossed out. Only where there is a discount. */
  wasGel?: number;
  /** The discount in per cent. Only where there is one. */
  discount?: number;
  /** In stock at owalalife.com when the catalogue was last synced. */
  available: boolean;
  /** Main photo: a path below the image CDN folder (see `lib/images.ts`). */
  image: string;
  /** The other photos Owala shows for this colour — lid, spout, lifestyle. */
  gallery?: string[];
  /** The colour as one tint — the dot on a card. */
  hex?: string;
  /** The colour Owala gives the "Add to cart" button on this colour's page… */
  button?: string;
  /** …and the button's text, where it isn't white. */
  buttonText?: string;
  /** A printed design rather than a plain colour (Owala's "Patterns" filter). */
  pattern?: boolean;
  /** Being phased out at owalalife.com. */
  lastChance?: boolean;
};

export type ProductOption = { name: string; values: string[] };

/** A row that switches between sibling products, e.g. Style: Handle / No Handle. */
export type LinkedRow = { label: string; products: { label: string; handle: string }[] };

/**
 * What a product is. Only drinkware holds a drink: it alone has a volume to give
 * in millilitres and a "for cold drinks" or "for hot and cold drinks".
 */
export type ProductKind = "drinkware" | "bag" | "accessory";

export type Product = {
  /** Owala's product handle, also our URL: /products/<handle>. */
  handle: string;
  title: string;
  kind: ProductKind;
  /** What it is for, where the shop said so itself — drinkware it added by hand. Owala's own follow `drinksOf`. */
  drinks?: Drinks;
  /** The option rows above the colours, in Owala's order. */
  optionOrder: string[];
  options: ProductOption[];
  linked?: LinkedRow[];
  /** Owala's usage or care guide for it, a PDF: a path below the image CDN folder. */
  guide?: string;
  variants: Variant[];
};

/**
 * A collection of Owala's shop — "FreeSip® Family", "Tumblers", "Bags"… A model
 * can sit in several.
 */
export type Category = {
  /** Owala's collection handle, also our URL: /collections/<handle>. */
  handle: string;
  /** Owala's English name; the Georgian one is in the messages. */
  title: string;
  /** What its products are. */
  kind: ProductKind;
  /** Handles of its models, in the menu's order. */
  products: string[];
};

export const COLOR = "Color";
export const SIZE = "Size";
export const MATERIAL = "Material";

/** Two collections that are not lists of models: every colour of everything, and the colours on their way out. */
export const ALL = "all";
export const LAST_CHANCE = "last-chance";

/** And one that is a list of models, but no category of its own: what sells best at Owala, across its categories. */
export const BEST_SELLERS = "best-sellers";

/** What a variant costs: its price in lari, after the discount where there is one. */
export function variantGel(variant: Variant): number {
  return variant.gel;
}

/** What a bottle or cup is made for: cold drinks only, or hot ones as well. */
export const DRINKS = ["cold", "hotCold"] as const;
export type Drinks = (typeof DRINKS)[number];

/**
 * What takes hot drinks as well as cold ones, by Owala's own word: the SmoothSip
 * mugs, the FreeSip Twist, and the straw tumbler that only special editions
 * come in (their style "Tumbler" or "40oz Tumbler"). Everything else that holds
 * a drink — the FreeSip bottles, the Sway, the FreeSip Tumbler, the kids'
 * models — is for cold drinks. A special edition can hold both kinds: there the
 * style of a variant says which it is. A bag or an accessory is for neither: null.
 * What the shop added by hand says for itself what it is for.
 */
export function drinksOf(product: Pick<Product, "handle" | "kind" | "drinks">, options: Selection = {}): Drinks | null {
  if (product.kind !== "drinkware") return null;
  if (product.drinks) return product.drinks;
  const style = (options.Style ?? "").trim();
  const hot = /smoothsip|twist/i.test(`${product.handle} ${style}`) || /^(\d+oz\s+)?tumbler$/i.test(style);
  return hot ? "hotCold" : "cold";
}

/**
 * Whether a product's "size" is what it holds — and so worth giving in
 * millilitres as well. The size of a spare straw or of a bottle boot is not: it
 * names the bottle the part is for. Owala's pet bowl is the one accessory that
 * holds water.
 */
export function sizeIsVolume(product: Pick<Product, "handle" | "kind">): boolean {
  return product.kind === "drinkware" || product.handle === "pet-bowl";
}

const matches = (variant: Variant, wanted: Selection) =>
  Object.entries(wanted).every(([name, value]) => variant.options[name] === value);

/**
 * The sizes of drinkware smallest first. Anything else stays in Owala's order —
 * also the sizes of an accessory, which name the bottles it fits.
 */
function sortValues(option: ProductOption, kind: ProductKind): string[] {
  if (option.name !== SIZE || kind !== "drinkware") return option.values;
  return [...option.values].sort((a, b) => (parseOz(a) ?? 0) - (parseOz(b) ?? 0));
}

/**
 * The option rows shown above the colours, as on owalalife.com: the size always,
 * any other option only when it offers a choice.
 */
export function optionRows(product: Product): ProductOption[] {
  return product.optionOrder
    .map((name) => product.options.find((option) => option.name === name))
    .filter((option): option is ProductOption => !!option && (option.name === SIZE || option.values.length > 1))
    .map((option) => ({ name: option.name, values: sortValues(option, product.kind) }));
}

/** Without what nobody types: "FreeSip® Sway" → "freesip sway". */
const plainName = (name: string) => name.toLowerCase().replace(/[®™]/g, "").replace(/\s+/g, " ").trim();

/**
 * The model a variant of a special edition is: a collection's style is named
 * after it — "FreeSip® Sway", "SmoothSip® Slider". Undefined where a variant has
 * no style, or a style that is no model of the catalogue's (Owala's "40oz Tumbler").
 */
export function modelOfStyle(style: string | undefined, models: Pick<Product, "handle" | "title">[]): string | undefined {
  if (!style) return undefined;
  return models.find((model) => plainName(model.title) === plainName(style))?.handle;
}

/**
 * The variant to show after the visitor picks `value` for the option `name`.
 * Keeps as much of the current choice as it can: first everything else, then
 * the other rows, then just the colour.
 */
export function changeOption(product: Product, current: Variant, name: string, value: string): Variant {
  const candidates = product.variants.filter((variant) => variant.options[name] === value);
  if (!candidates.length) return current;

  const others = Object.entries(current.options).filter(([other]) => other !== name);
  const everything = Object.fromEntries(others);
  const rows = Object.fromEntries(others.filter(([other]) => other !== COLOR));
  const colour = Object.fromEntries(others.filter(([other]) => other === COLOR));

  for (const wanted of [everything, rows, colour, {}]) {
    const pool = candidates.filter((variant) => matches(variant, wanted));
    if (pool.length) return pool.find((variant) => variant.available) ?? pool[0];
  }
  return candidates[0];
}

export type ColorChoice = { name: string; variant: Variant };

/** The colours offered for the current size / material / style, in Owala's order. */
export function colorChoices(product: Product, current: Variant): ColorChoice[] {
  const rows = Object.fromEntries(Object.entries(current.options).filter(([name]) => name !== COLOR));
  const byColor = new Map<string, Variant>();
  for (const variant of product.variants) {
    if (matches(variant, rows) && !byColor.has(variant.options[COLOR])) byColor.set(variant.options[COLOR], variant);
  }
  const order = product.options.find((option) => option.name === COLOR)?.values ?? [...byColor.keys()];
  return order.flatMap((name) => {
    const variant = byColor.get(name);
    return variant ? [{ name, variant }] : [];
  });
}

/**
 * The variant a product page opens with: the one the URL asks for, or the
 * closest to it; with no wishes, the first one in stock — Owala's default too.
 */
export function initialVariant(product: Product, wanted: Selection = {}): Variant {
  let best = product.variants[0];
  let bestScore = -1;
  for (const variant of product.variants) {
    let score = 0;
    for (const [name, value] of Object.entries(wanted)) {
      // A matching size or material matters more than a matching colour.
      if (variant.options[name] === value) score += name === COLOR ? 2 : 3;
    }
    score = score * 2 + (variant.available ? 1 : 0);
    if (score > bestScore) {
      best = variant;
      bestScore = score;
    }
  }
  return best;
}

/** The selection as a query string with Owala's own parameter names: `Color=Denim&Size=24oz`. */
export function selectionQuery(selection: Selection): string {
  return new URLSearchParams(selection).toString();
}

/** The options named in a query string that this product actually has. */
export function selectionFromQuery(product: Product, query: URLSearchParams): Selection {
  const selection: Selection = {};
  for (const option of product.options) {
    const value = query.get(option.name);
    if (value && option.values.includes(value)) selection[option.name] = value;
  }
  return selection;
}

export function productPath(handle: string, selection?: Selection): string {
  const query = selection ? selectionQuery(selection) : "";
  return `/products/${handle}${query ? `?${query}` : ""}`;
}

export function collectionPath(handle: string): string {
  return `/collections/${handle}`;
}

/** A model as a tile or a menu entry: its face and what it comes in. */
export type ProductSummary = {
  handle: string;
  title: string;
  kind: ProductKind;
  /** Photo of the variant its page opens with. */
  image: string;
  /** Its sizes as Owala writes them; those of drinkware smallest first. */
  sizes: string[];
  /** Its sizes are what it holds: they are given in millilitres too. */
  volumes: boolean;
  /** Lowest price among the variants in stock (among all, when none is). */
  fromGel: number;
  /** What that variant cost before its discount, and the discount in per cent — where it has one. */
  fromWasGel?: number;
  fromDiscount?: number;
  /** The largest discount among all its variants, in per cent — where any has one. */
  discount?: number;
  /** Every variant costs the same. */
  onePrice: boolean;
  /** How many colours it comes in. */
  colors: number;
  /** What it is for — both kinds where a special edition has bottles and mugs; none for a bag or an accessory. */
  drinks: Drinks[];
  /** Nothing of it is in stock. */
  soldOut: boolean;
};

export function summarize(product: Product): ProductSummary {
  const inStock = product.variants.filter((variant) => variant.available);
  // The first of the cheapest: equals keep the catalogue's order.
  const cheapest = (inStock.length ? inStock : product.variants).reduce((best, variant) => (variant.gel < best.gel ? variant : best));
  const discount = Math.max(0, ...product.variants.map((variant) => variant.discount ?? 0));
  const sizes = product.options.find((option) => option.name === SIZE);
  const kinds = new Set(product.variants.map((variant) => drinksOf(product, variant.options)));
  return {
    drinks: DRINKS.filter((kind) => kinds.has(kind)),
    handle: product.handle,
    title: product.title,
    kind: product.kind,
    image: initialVariant(product).image,
    sizes: sizes ? sortValues(sizes, product.kind) : [],
    volumes: sizeIsVolume(product),
    fromGel: cheapest.gel,
    ...(cheapest.wasGel !== undefined && { fromWasGel: cheapest.wasGel, fromDiscount: cheapest.discount }),
    ...(discount > 0 && { discount }),
    onePrice: new Set(product.variants.map(variantGel)).size === 1,
    colors: product.options.find((option) => option.name === COLOR)?.values.length ?? 0,
    soldOut: inStock.length === 0,
  };
}

/** A card of the "all products" grid: one colour of one model in one size — as Owala lists its shop. */
export type ShopItem = {
  handle: string;
  title: string;
  kind: ProductKind;
  sku: string;
  /** Every option of the variant, colour included — for the link to its page and for the cart. */
  options: Selection;
  /** Null for what comes in no colours: a pack of stickers. */
  color: string | null;
  /** The size as Owala writes it ("24oz"), where the model has sizes. */
  size: string | null;
  /** What it holds, in ounces; null where the "size" names the bottle a part is for (see `sizeIsVolume`). */
  oz: number | null;
  /** What it costs — after the discount, where there is one. */
  gel: number;
  /** The price before the discount, and the discount in per cent — where there is one. */
  wasGel?: number;
  discount?: number;
  available: boolean;
  image: string;
  drinks: Drinks | null;
  hex?: string;
  pattern?: boolean;
  lastChance?: boolean;
};

/** Every variant of every product as a card, in the catalogue's order. */
export function shopItems(products: Product[]): ShopItem[] {
  return products.flatMap((product) =>
    product.variants.map((variant) => {
      const size = variant.options[SIZE] ?? null;
      return {
        handle: product.handle,
        title: product.title,
        kind: product.kind,
        sku: variant.sku,
        options: variant.options,
        color: variant.options[COLOR] ?? null,
        size,
        oz: size && sizeIsVolume(product) ? parseOz(size) : null,
        gel: variantGel(variant),
        wasGel: variant.wasGel,
        discount: variant.discount,
        available: variant.available,
        image: variant.image,
        drinks: drinksOf(product, variant.options),
        hex: variant.hex,
        pattern: variant.pattern,
        lastChance: variant.lastChance,
      };
    }),
  );
}
