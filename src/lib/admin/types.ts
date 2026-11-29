import type { Drinks, ProductKind, Selection } from "@/lib/catalog";
import type { CatalogSource } from "@/lib/catalog-docs";
import type { OrderSource, OrderStatus } from "@/lib/order-types";

// What the admin panel's server pages hand to its client components, and what its server actions take and
// answer: plain data only — database ids as strings, days as "YYYY-MM-DD".

/**
 * How a server action ends: done — with something to hand back, where it has it —, or not, with the reason
 * in words the screen shows. `unauthorized`: the session ran out, and the screen reloads into the sign-in form.
 */
export type ActionResult<Data = undefined> = { ok: true; data?: Data } | { ok: false; error: string; unauthorized?: boolean };

// ── products ─────────────────────────────────────────────────────────────────────────────────────────────

/** A variant as the product's editor shows it. */
export type AdminVariant = {
  id: string;
  sku: string;
  options: Selection;
  /** Everything but the colour, as one line: "24oz · Stainless Steel". Variants are listed by it. */
  group: string;
  color: string | null;
  image: string;
  hex: string | null;
  available: boolean;
  /** Owala's price in dollars, and what it comes to in lari by the shop's formula; null for one added by hand. */
  usd: number | null;
  formulaGel: number | null;
  /** The price set by hand, if any. */
  priceGel: number | null;
  /** The discount set on this variant itself, if any. */
  discountPercent: number | null;
  /** What the site shows: the regular price, the discount in force (its own or the model's; 0 for none) and what is paid. */
  regularGel: number | null;
  discount: number;
  gel: number | null;
  hidden: boolean;
  deleted: boolean;
  /** No longer at owalalife.com. */
  gone: boolean;
  /** Added by hand: all of it is the shop's to edit. */
  manual: boolean;
};

export type AdminCategory = { handle: string; title: string };

/** A model with everything the editor needs. */
export type AdminProduct = {
  handle: string;
  title: string;
  kind: ProductKind;
  drinks: Drinks | null;
  source: CatalogSource;
  /** Handles of the categories it is listed in. */
  categories: string[];
  discountPercent: number | null;
  hidden: boolean;
  deleted: boolean;
  gone: boolean;
  /** The names of its options, in the order they are asked for: "Size", "Material", "Color". */
  optionNames: string[];
  /** The values each option has so far — suggestions for a variant added by hand. */
  optionValues: Record<string, string[]>;
  variants: AdminVariant[];
};

/** A model as one row of the products list. */
export type AdminProductSummary = {
  handle: string;
  title: string;
  kind: ProductKind;
  source: CatalogSource;
  image: string | null;
  /** Variants that are not deleted, and how many of them the site shows. */
  variants: number;
  shown: number;
  /** The lowest and the highest price paid among the shown variants. */
  minGel: number | null;
  maxGel: number | null;
  /** The model's own discount, and how many variants are sold at a discount in all. */
  discountPercent: number | null;
  discounted: number;
  /** How many variants have a price set by hand. */
  handPriced: number;
  hiddenVariants: number;
  hidden: boolean;
  deleted: boolean;
  gone: boolean;
  /** What a search finds it by: name, handle, colours and codes, lower case. */
  search: string;
};

/** What the form of a variant added by hand sends. */
export type VariantInput = {
  options: Selection;
  sku: string;
  priceGel: number | null;
  image: string;
  hex: string;
  available: boolean;
};

/** What the form of a product added by hand sends. */
export type ProductInput = {
  title: string;
  kind: ProductKind;
  drinks: Drinks | null;
  categories: string[];
};

/** What is changed on the chosen variants; a field left out stays as it is, null takes a price or a discount away. */
export type VariantPatch = {
  priceGel?: number | null;
  discountPercent?: number | null;
  hidden?: boolean;
  available?: boolean;
};

// ── orders ───────────────────────────────────────────────────────────────────────────────────────────────

/** A variant the order form can add to a sale. */
export type PickerItem = {
  handle: string;
  variantId: string;
  sku: string;
  title: string;
  /** "24oz · Denim". */
  label: string;
  image: string;
  /** The catalogue's price today, after its discount. Null for one without a price. */
  gel: number | null;
  /** Not shown on the site right now — still sellable by hand. */
  hidden: boolean;
  available: boolean;
};

export type AdminOrderLine = {
  /** Names the line within its order. */
  key: string;
  handle: string;
  sku: string;
  title: string;
  /** "24oz · Denim". */
  label: string;
  image: string;
  /** What one piece was sold for. */
  gel: number;
  quantity: number;
  lineGel: number;
};

export type AdminOrder = {
  id: string;
  /** "OS-1042". */
  number: string;
  source: OrderSource;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  /** What the site's order form asked besides: where to deliver, and the customer's own comment. */
  customerCity: string;
  customerAddress: string;
  customerNote: string;
  items: AdminOrderLine[];
  totalGel: number;
  totalItems: number;
  paidGel: number;
  remainingGel: number;
  /** The day of the sale. */
  orderedAt: string;
  /** The day the goods are expected, if known. */
  expectedAt: string | null;
  /** The shop's own note. */
  note: string;
};

/** What the order form sends. */
export type OrderInput = {
  /** Missing: a new order. */
  id?: string;
  customerName: string;
  customerPhone: string;
  items: OrderLineInput[];
  paidGel: number | null;
  status: OrderStatus;
  orderedAt: string;
  expectedAt: string | null;
  note: string;
};

export type OrderLineInput = {
  /** A line the order already has: it keeps what it recorded of the product. */
  key?: string;
  /** A line added now: the variant to copy from the catalogue. */
  handle?: string;
  variantId?: string;
  quantity: number | null;
  /** What one piece is sold for. */
  gel: number | null;
};
