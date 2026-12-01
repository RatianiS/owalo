import type { Drinks, ProductKind, Selection } from "@/lib/catalog";
import type { CatalogSource, Review, SoldOutRule } from "@/lib/catalog-docs";
import type { ProductContent } from "@/lib/content";
import type { LedgerKind } from "@/lib/ledger";
import type { OrderSource, OrderStatus } from "@/lib/order-types";
import type { CostBasis, CostKind, Currency, ExpenseCategory } from "@/lib/stock";
import type { PriceOperation } from "./price-math";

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
  /** New at Owala and waiting for the shop's word. (What the shop turned down is not listed at all.) */
  pending: boolean;
  /** Pieces of it on the shop's own shelf that nobody has a claim on. */
  shelf: number;
};

export type AdminCategory = { handle: string; title: string };

/** The shop's text about a product as the panel shows and edits it, and where it lies. */
export type AdminContent = {
  content: ProductContent | null;
  /** In the database, or still only in the file the site is built with. Null: nothing is written yet. */
  source: "database" | "file" | null;
};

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
  /** The model's own rule for what is out of stock; null: the shop's setting decides. */
  soldOut: SoldOutRule | null;
  /** The shop's setting: whether what is out of stock stays on the site. */
  showSoldOut: boolean;
  /** The names of its options, in the order they are asked for: "Size", "Material", "Color". */
  optionNames: string[];
  /** The values each option has so far — suggestions for a variant added by hand. */
  optionValues: Record<string, string[]>;
  variants: AdminVariant[];
  text: AdminContent;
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
  /** New colours or sizes of it that wait for the shop's word. */
  pending: number;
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

// ── prices ───────────────────────────────────────────────────────────────────────────────────────────────

/** A variant as one row of the prices screen. */
export type PriceRow = {
  handle: string;
  title: string;
  /** Handles of the categories the model is listed in. */
  categories: string[];
  variantId: string;
  sku: string;
  /** "24oz · Denim". */
  label: string;
  size: string | null;
  image: string;
  usd: number | null;
  /** What the dollar price comes to by the formula; null for a variant added by hand. */
  formulaGel: number | null;
  /** The price set by hand, if any. */
  priceGel: number | null;
  /** The regular price in force — set by hand, else the formula's — and what is paid once the discount is off. */
  regularGel: number;
  gel: number;
  discount: number;
  /** Kept off the site by the shop: the variant or its model is hidden. */
  hidden: boolean;
};

/** The price of one variant as the prices screen sends it: a whole number of lari, or null for "back to the formula". */
export type PriceInput = { handle: string; variantId: string; priceGel: number | null };

/** One variant of a change of prices: what it cost before and after. */
export type PriceChangeItem = {
  handle: string;
  variantId: string;
  sku: string;
  title: string;
  label: string;
  /** The price set by hand before and after; null: the formula's price stood. */
  before: number | null;
  after: number | null;
  /** The regular price before and after, whoever set it. */
  beforeGel: number;
  afterGel: number;
};

/** A change of prices as the history lists it. */
export type AdminPriceChange = {
  id: string;
  /** When, on Georgia's clock: the day and "HH:MM". */
  day: string;
  time: string;
  by: string;
  operation: PriceOperation;
  items: PriceChangeItem[];
  /** Taken back: when, and how many prices went back — the rest had been changed again since. */
  undone: { day: string; restored: number; skipped: number } | null;
};

// ── orders ───────────────────────────────────────────────────────────────────────────────────────────────

/** A variant the order form can add to a sale — and the purchase form to a purchase. */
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
  /** Owala's price in dollars; null for one added by hand. */
  usd: number | null;
  /** Not shown on the site right now — still sellable by hand. */
  hidden: boolean;
  available: boolean;
  /** Pieces the shop has that nobody has a claim on: on its shelf, and on their way. */
  free: number;
  coming: number;
};

export type AdminOrderLine = {
  /** Names the line within its order. */
  key: string;
  handle: string;
  sku: string;
  /** The variant's id in the catalogue; null for a line stored before lines kept it — such a line cannot take stock. */
  variantId: string | null;
  title: string;
  /** "24oz · Denim". */
  label: string;
  image: string;
  /** What one piece was sold for. */
  gel: number;
  quantity: number;
  lineGel: number;
  /** How many of its pieces come out of the shop's stock, and what those cost. */
  fromStock: number;
  costGel: number;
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
  /** Everything the buyer pays: the lines and the delivery fee. */
  totalGel: number;
  /** The lines alone, and the delivery fee. */
  itemsGel: number;
  deliveryGel: number;
  totalItems: number;
  paidGel: number;
  remainingGel: number;
  /** Pieces taken from the shop's stock, and what they cost; the profit is known once every piece has a cost. */
  fromStock: number;
  costGel: number;
  /** The total less the cost — null while some piece has no cost. */
  profitGel: number | null;
  /** The day of the order. */
  orderedAt: string;
  /** The day the goods are expected, if known. */
  expectedAt: string | null;
  /** The day it became "sold": the day its income and profit are counted on. Null for an order that is not sold. */
  completedAt: string | null;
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
  /** What the buyer pays for delivery, on top of the lines. */
  deliveryGel: number | null;
  paidGel: number | null;
  status: OrderStatus;
  orderedAt: string;
  expectedAt: string | null;
  /** For a sold order: the day it was handed over. Null: today, or the day it already has. */
  completedAt: string | null;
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
  /** Take its pieces from the shop's stock, as far as there are any. */
  stock: boolean;
};

// ── stock ────────────────────────────────────────────────────────────────────────────────────────────────

export type AdminPurchaseCost = {
  id: string;
  kind: CostKind;
  label: string;
  amount: number;
  currency: Currency;
  basis: CostBasis;
  amountGel: number;
  /** VAT left to the rule: 18% of the goods, the carriage and the duty, worked out anew whenever the purchase is saved. */
  auto?: boolean;
};

/** An order that holds pieces of a lot. */
export type LotTake = { orderId: string; number: string; customerName: string; status: OrderStatus; quantity: number };

/** An order that holds pieces of a purchase: whose it is, and how many pieces of the purchase it holds in all. */
export type PurchaseOrderRef = { id: string; number: string; customerName: string; status: OrderStatus; pieces: number };

export type AdminPurchaseLine = {
  lineId: string;
  handle: string;
  variantId: string;
  sku: string;
  title: string;
  /** "24oz · Denim". */
  label: string;
  image: string;
  quantity: number;
  unitUsd: number;
  goodsGel: number;
  sharedGel: number;
  costGel: number;
  /** The full cost of one piece. */
  unitCostGel: number;
  /** What has become of its pieces: spoken for by open orders, sold, lost — and what nobody has a claim on. */
  reserved: number;
  sold: number;
  lost: number;
  free: number;
  /** The orders that hold its pieces; filled in on the purchase's own page only. */
  takes: LotTake[];
};

export type AdminPurchase = {
  id: string;
  /** "PO-1004". */
  number: string;
  purchasedAt: string;
  /** Null while it is on its way. */
  arrivedAt: string | null;
  usdRate: number;
  lines: AdminPurchaseLine[];
  costs: AdminPurchaseCost[];
  goodsUsd: number;
  goodsGel: number;
  costsGel: number;
  totalGel: number;
  pieces: number;
  note: string;
  /** The orders that hold pieces of it, oldest first: who it was bought for. Empty: all of it is the shop's own stock. */
  orders: PurchaseOrderRef[];
};

/** A line of an open order that still lacks pieces: what a purchase can be bought for. */
export type WaitingLine = {
  /** `orderId:lineId` — names the line among all orders. */
  key: string;
  orderId: string;
  lineId: string;
  number: string;
  customerName: string;
  orderedAt: string;
  variantId: string;
  handle: string;
  sku: string;
  title: string;
  label: string;
  image: string;
  /** Pieces no stock has been taken for yet. */
  short: number;
};

export type PurchaseLineInput = {
  /** A line the purchase already has: it keeps what it recorded of the product. */
  lineId?: string;
  /** A line added now: the variant to copy from the catalogue. */
  handle?: string;
  variantId?: string;
  quantity: number | null;
  unitUsd: number | null;
  /** The waiting lines of open orders its pieces go to first; what is left over is the shop's free stock. */
  serve: { orderId: string; lineId: string }[];
};

export type PurchaseCostInput = {
  kind: CostKind;
  label: string;
  /** Not read for VAT left to the rule: the server works that out itself. */
  amount: number | null;
  currency: Currency;
  basis: CostBasis;
  /** For VAT only: left to the rule rather than typed. */
  auto?: boolean;
};

/**
 * The sale a purchase was made for, written down together with it: everything the order form asks, and which
 * of the purchase's lines it sells. The order is stored with the purchase, and its pieces are taken from it.
 */
export type PurchaseOrderInput = Omit<OrderInput, "id" | "items"> & {
  items: {
    /** The line of the purchase it sells, by its place in `PurchaseInput.lines`. */
    line: number;
    /** How many of the line's pieces are the buyer's; the rest is the shop's own stock. */
    quantity: number | null;
    /** What one piece is sold for. */
    gel: number | null;
  }[];
};

/** What the purchase form sends. */
export type PurchaseInput = {
  /** Missing: a new purchase. */
  id?: string;
  purchasedAt: string;
  /** Null: still on its way. */
  arrivedAt: string | null;
  usdRate: number | null;
  lines: PurchaseLineInput[];
  costs: PurchaseCostInput[];
  note: string;
  /** For a new purchase that was bought for a buyer: the order to write down with it. */
  order?: PurchaseOrderInput | null;
};

/** The dollar's official rate on a day, as the National Bank of Georgia set it. */
export type UsdRate = {
  /** The day it is the rate of. */
  day: string;
  /** Lari for one dollar. */
  rate: number;
  /** What it moved by since the rate before; negative: the lari got stronger. Null where that is not known. */
  change: number | null;
  /** The day the bank set it for: an earlier one than `day` on a weekend or a holiday. */
  setFor: string;
  /** The bank could not be asked: this is the last rate the panel wrote down before that day. */
  stale: boolean;
};

/** One movement of a variant's stock, as its journal lists it. */
export type StockMove = {
  day: string;
  /** Pieces in (+) or out (−). */
  quantity: number;
  kind: "arrived" | "coming" | "reserved" | "sold" | "lost";
  /** What moved them: "PO-1004", "OS-1012 · ნინო". */
  text: string;
  /** The page of the purchase or the order behind it. */
  href: string | null;
};

/** What the shop has of one variant. */
export type StockLevel = {
  variantId: string;
  handle: string;
  sku: string;
  title: string;
  /** "24oz · Denim". */
  label: string;
  image: string;
  /** Pieces bought in all — and what has become of them: */
  purchased: number;
  /** …on the shelf, nobody's yet; */
  free: number;
  /** …on the shelf, spoken for by an open order; */
  reserved: number;
  /** …still on their way (spoken for or not); */
  coming: number;
  sold: number;
  lost: number;
  /** What the pieces the shop still owns cost: on the shelf, spoken for, on their way. */
  valueGel: number;
  /** Pieces of open orders that no stock has been taken for: to be bought. */
  short: number;
  /** Its journal, newest first. */
  moves: StockMove[];
  /** What a search finds it by, lower case. */
  search: string;
};

export type StockTotals = {
  free: number;
  reserved: number;
  coming: number;
  sold: number;
  lost: number;
  short: number;
  /** What the shop's stock is worth at cost: all of it, and the part still on its way. */
  valueGel: number;
  comingGel: number;
};

// ── money ────────────────────────────────────────────────────────────────────────────────────────────────

export type AdminExpense = {
  id: string;
  date: string;
  amountGel: number;
  category: ExpenseCategory;
  note: string;
  /** For a loss of stock: what was lost. */
  stock: { variantId: string; title: string; label: string; sku: string; image: string; quantity: number } | null;
};

/** What the expense form sends. */
export type ExpenseInput = {
  /** Missing: a new expense. */
  id?: string;
  date: string;
  /** Left to the server for a loss of stock: there the amount is what the lost pieces cost. */
  amountGel: number | null;
  category: ExpenseCategory;
  note: string;
  /** For a loss of pieces the shop has in stock: which variant and how many. */
  stock: { variantId: string; quantity: number | null } | null;
};

/** A variant the shop has pieces of to lose: what the expense form offers for a loss. */
export type ShelfItem = {
  variantId: string;
  sku: string;
  title: string;
  label: string;
  image: string;
  /** Pieces nobody has a claim on, on the shelf or on their way. */
  free: number;
  /** What the piece that would go next cost. */
  unitCostGel: number;
};

/** A sale that counts: an order that was sold, with what it brought and what it cost. */
export type SaleRow = {
  id: string;
  number: string;
  /** The day it was sold. */
  day: string;
  customerName: string;
  itemsGel: number;
  deliveryGel: number;
  pieces: number;
  /** Pieces whose cost is known, and that cost. */
  covered: number;
  costGel: number;
  /** What it brought less what it cost — over the pieces whose cost is known and the delivery fee. */
  profitGel: number;
};

export type FinanceMonth = {
  /** "YYYY-MM". */
  month: string;
  orders: number;
  salesGel: number;
  deliveryGel: number;
  cogsGel: number;
  expensesGel: number;
  /** What the shop paid its people in the month. */
  salariesGel: number;
  profitGel: number;
  /** Sold pieces whose cost is not known: the profit of the month is too high by what they cost. */
  uncovered: number;
};

/** The shop's money over a stretch of time: what came in, what it cost, what was spent, what is left. */
export type FinanceStats = {
  summary: {
    orders: number;
    pieces: number;
    salesGel: number;
    deliveryGel: number;
    incomeGel: number;
    cogsGel: number;
    expensesGel: number;
    /** Salaries paid: a cost like the expenses, kept apart from them. */
    salariesGel: number;
    /** The income less the cost of what was sold, the expenses and the salaries. */
    profitGel: number;
    /** What the owner took out and put in over the period. Neither is part of the profit. */
    withdrawnGel: number;
    depositedGel: number;
    /** Sold pieces whose cost is not known, and how many orders they are in. */
    uncovered: number;
    uncoveredOrders: number;
  };
  /** Every month of the period that had a sale, an expense or a salary, newest first. */
  months: FinanceMonth[];
  /** The expenses of the period by what they were for, the largest first. */
  expenses: { category: ExpenseCategory; amountGel: number; count: number }[];
  /** The sales of the period, newest first. */
  sales: SaleRow[];
  /** As things stand now, whatever the period: what the stock is worth at cost… */
  stock: { valueGel: number; comingGel: number; pieces: number };
  /** …and what the open orders will bring, and how much of that is paid already. */
  open: { orders: number; totalGel: number; paidGel: number };
};

/** A salary paid, or money the owner took out of the shop or put into it. */
export type AdminLedgerEntry = {
  id: string;
  kind: LedgerKind;
  date: string;
  amountGel: number;
  /** Who was paid, who took the money out or put it in. Always there for a salary; may be empty otherwise. */
  person: string;
  note: string;
};

/** What the form of a salary, a withdrawal or a deposit sends. */
export type LedgerInput = {
  /** Missing: a new entry. */
  id?: string;
  kind: LedgerKind;
  date: string;
  amountGel: number | null;
  person: string;
  note: string;
};

/**
 * The shop's budget as things stand now: the money it has by its own books, every sum that makes it up, and
 * — beside the money — what the buyers still owe and what the stock is worth.
 */
export type BudgetStats = {
  budgetGel: number;
  depositedGel: number;
  receivedGel: number;
  purchasesGel: number;
  expensesGel: number;
  salariesGel: number;
  withdrawnGel: number;
  /** Still owed by the buyers on orders that were not cancelled. */
  owedGel: number;
  /** What the pieces the shop still owns cost: money that comes back as they are sold. */
  stockGel: number;
};

// ── what is new at Owala ─────────────────────────────────────────────────────────────────────────────────

/** A variant that waits for the shop's word, or that the shop turned down. */
export type NewsVariant = {
  id: string;
  sku: string;
  /** Everything but the colour, as one line: "24oz · Stainless Steel". */
  group: string;
  color: string | null;
  /** "24oz · Denim". */
  label: string;
  image: string;
  hex: string | null;
  available: boolean;
  usd: number | null;
  formulaGel: number | null;
  /** A price the shop has set already. */
  priceGel: number | null;
  review: Review;
};

/** A model with something new: the whole of it, or colours and sizes of a model the shop has already. */
export type NewsCard = {
  handle: string;
  title: string;
  kind: ProductKind;
  /** A model the shop does not have yet — or, false, new variants of one it has. */
  isNew: boolean;
  /** The model itself was turned down. */
  rejected: boolean;
  image: string | null;
  /** More photos of its first variant: how Owala shows it. */
  gallery: string[];
  sizes: string[];
  colors: number;
  /** Where Owala's menu lists it, and where the shop has put it instead — null while it has not. */
  owalaCategories: string[];
  categories: string[] | null;
  /** The variants that wait, and the ones turned down. */
  pending: NewsVariant[];
  rejectedVariants: NewsVariant[];
  /** How many variants of the model the shop sells already. */
  inShop: number;
  /** Owala's care or usage guide, a full address; null where it has none. */
  guide: string | null;
  text: AdminContent;
};

/** What "add to the site" sends for one model. */
export type ApproveInput = {
  handle: string;
  /** The variants to take into the shop; null: every one that waits. */
  variantIds: string[] | null;
  /** Prices set by hand, by variant id; a variant not named keeps the formula's price. */
  prices: Record<string, number>;
  /** The categories to list the model in; null: where Owala lists it. */
  categories: string[] | null;
};

/** The parts of a product's text the panel edits; the tables and the questions stay as they are. */
export type ContentInput = {
  tagline: { ka: string; en: string };
  description: { ka: string; en: string };
  /** One line per entry, the same number of lines in both languages. */
  features: { ka: string; en: string };
  care: { ka: string; en: string };
  notes: { ka: string; en: string };
};
