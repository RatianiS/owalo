import "server-only";
import type { Collection, Db, ObjectId } from "mongodb";
import type { Selection } from "./catalog";
import type { OrderStatus } from "./order-types";
import { ORDERS, type StoredOrder } from "./orders";
import { lotKey, type CostBasis, type CostKind, type Currency, type ExpenseCategory } from "./stock";

// The shop's own stock as it lies in MongoDB.
//
// Nothing here keeps a count that could drift. What came in is the lines of the purchases — each line a lot:
// so many pieces of one variant at one cost. What went out is written where it happened: an order's line
// says which lots its pieces were taken from (`OrderLine.stock`), and so does a loss among the expenses.
// How many pieces are left of a lot is always worked out from those three — the purchases, the orders, the
// expenses — and so is the journal of what moved when.
//
// A piece's cost is read from its lot whenever it is needed, never copied: when the duty of a purchase is
// filled in a month later, the profit of what was already sold from it comes right by itself.

export const PURCHASES = "purchases";
export const EXPENSES = "expenses";

/** So many pieces out of one lot: on an order's line, or on a loss. */
export type StockTake = { purchaseId: ObjectId; lineId: string; quantity: number };

/** One line of a purchase — a lot: the variant as the catalogue described it on the day, how many, and at what cost. */
export type PurchaseLineDoc = {
  /** Names the line within its purchase. */
  lineId: string;
  handle: string;
  /** The variant's id in the catalogue: what stock is counted by. */
  variantId: string;
  sku: string;
  title: string;
  options: Selection;
  image: string;
  quantity: number;
  /** What one piece was bought for, in dollars. */
  unitUsd: number;
  // — worked out when the purchase is saved (`landedCosts` in `src/lib/stock.ts`) —
  goodsGel: number;
  sharedGel: number;
  costGel: number;
  /** The full cost of one piece, in lari: what the profit of a sale is counted against. */
  unitCostGel: number;
};

/** A cost of bringing the purchase over, spread over its lines. */
export type PurchaseCostDoc = {
  id: string;
  kind: CostKind;
  /** The shop's own word for it — what an "other" cost is. */
  label: string;
  amount: number;
  currency: Currency;
  basis: CostBasis;
  /** In lari, at the purchase's rate. */
  amountGel: number;
  /**
   * VAT left to the rule (`importVat` in `src/lib/stock.ts`) rather than typed: its amount is worked out
   * anew from the goods, the carriage and the duty whenever the purchase is saved.
   */
  auto?: boolean;
};

/** A purchase as it lies in the `purchases` collection. */
export type PurchaseDoc = {
  /** Human-friendly and unique: "PO-1004". */
  number: string;
  seq: number;
  /** The day it was bought, at midnight UTC. */
  purchasedAt: Date;
  /** The day it arrived, at midnight UTC; null while it is on its way — its pieces are not on the shelf yet. */
  arrivedAt: Date | null;
  /** Lari for one dollar, as the shop paid. */
  usdRate: number;
  lines: PurchaseLineDoc[];
  costs: PurchaseCostDoc[];
  goodsUsd: number;
  goodsGel: number;
  costsGel: number;
  totalGel: number;
  pieces: number;
  note: string;
  createdAt: Date;
  updatedAt: Date;
};

/** An expense as it lies in the `expenses` collection. */
export type ExpenseDoc = {
  /** The day it was spent, at midnight UTC. */
  date: Date;
  /** In lari. For a loss of stock: what the lost pieces cost when it was saved — read anew from their lots when shown. */
  amountGel: number;
  category: ExpenseCategory;
  note: string;
  /** For a loss of pieces the shop had in stock: what was lost, and which lots it came out of. */
  stock?: {
    handle: string;
    variantId: string;
    sku: string;
    title: string;
    options: Selection;
    image: string;
    quantity: number;
    lots: StockTake[];
  };
  createdAt: Date;
  updatedAt: Date;
};

export function purchasesOf(db: Db): Collection<PurchaseDoc> {
  return db.collection<PurchaseDoc>(PURCHASES);
}

export function expensesOf(db: Db): Collection<ExpenseDoc> {
  return db.collection<ExpenseDoc>(EXPENSES);
}

/** The statuses of an order that is still on its way: its pieces are spoken for, not sold. */
export const OPEN_STATUSES: OrderStatus[] = ["new", "in_progress", "delayed"];

/** A lot as the sums need it. */
export type Lot = {
  key: string;
  purchaseId: string;
  lineId: string;
  /** The purchase's number and its place in the run of purchases. */
  number: string;
  seq: number;
  variantId: string;
  handle: string;
  sku: string;
  title: string;
  options: Selection;
  image: string;
  quantity: number;
  unitCostGel: number;
  /** On the shelf — or, while false, on its way. */
  arrived: boolean;
  /** The day it arrived; for one on its way, the day it was bought. */
  at: Date;
};

/** What has left a lot: pieces spoken for by open orders, pieces sold, pieces lost. */
export type LotUse = { reserved: number; sold: number; lost: number };

export const NO_USE: LotUse = { reserved: 0, sold: 0, lost: 0 };

/** How many pieces of a lot nobody has a claim on. */
export function freeOf(lot: Pick<Lot, "quantity">, use: LotUse = NO_USE): number {
  return lot.quantity - use.reserved - use.sold - use.lost;
}

/** The lots in the order their pieces are handed out: what stands on the shelf before what is on its way, the oldest first. */
export function byAge(a: Lot, b: Lot): number {
  return Number(b.arrived) - Number(a.arrived) || a.at.getTime() - b.at.getTime() || a.seq - b.seq;
}

/** Every lot there is, by its key. The purchases are few: one read brings them all. */
export async function readLots(db: Db): Promise<Map<string, Lot>> {
  const purchases = await purchasesOf(db)
    .find({}, { projection: { number: 1, seq: 1, purchasedAt: 1, arrivedAt: 1, lines: 1 } })
    .toArray();
  const lots = new Map<string, Lot>();
  for (const purchase of purchases) {
    for (const line of purchase.lines) {
      const key = lotKey(purchase._id, line.lineId);
      lots.set(key, {
        key,
        purchaseId: purchase._id.toHexString(),
        lineId: line.lineId,
        number: purchase.number,
        seq: purchase.seq,
        variantId: line.variantId,
        handle: line.handle,
        sku: line.sku,
        title: line.title,
        options: line.options,
        image: line.image,
        quantity: line.quantity,
        unitCostGel: line.unitCostGel,
        arrived: purchase.arrivedAt !== null,
        at: purchase.arrivedAt ?? purchase.purchasedAt,
      });
    }
  }
  return lots;
}

type UseRow = { _id: { purchaseId: ObjectId; lineId: string; sold?: boolean }; quantity: number };

/**
 * What has left each lot, by the lot's key — two sums side by side, one over the orders and one over the
 * losses. A cancelled order holds no pieces: its lines let go of them when it is cancelled, and it is left
 * out here as well.
 */
export async function lotUses(db: Db): Promise<Map<string, LotUse>> {
  const [taken, lost] = await Promise.all([
    db
      .collection<StoredOrder>(ORDERS)
      .aggregate<UseRow>([
        { $match: { status: { $ne: "cancelled" }, items: { $elemMatch: { "stock.0": { $exists: true } } } } },
        { $unwind: "$items" },
        { $unwind: "$items.stock" },
        {
          $group: {
            _id: { purchaseId: "$items.stock.purchaseId", lineId: "$items.stock.lineId", sold: { $eq: ["$status", "sold"] } },
            quantity: { $sum: "$items.stock.quantity" },
          },
        },
      ])
      .toArray(),
    expensesOf(db)
      .aggregate<UseRow>([
        { $match: { "stock.lots.0": { $exists: true } } },
        { $unwind: "$stock.lots" },
        { $group: { _id: { purchaseId: "$stock.lots.purchaseId", lineId: "$stock.lots.lineId" }, quantity: { $sum: "$stock.lots.quantity" } } },
      ])
      .toArray(),
  ]);

  const uses = new Map<string, LotUse>();
  const usageOf = (row: UseRow) => {
    const key = lotKey(row._id.purchaseId, row._id.lineId);
    const use = uses.get(key) ?? { ...NO_USE };
    uses.set(key, use);
    return use;
  };
  for (const row of taken) usageOf(row)[row._id.sold ? "sold" : "reserved"] += row.quantity;
  for (const row of lost) usageOf(row).lost += row.quantity;
  return uses;
}

/** What the shop has of each variant that nobody has a claim on: on the shelf, and on its way. */
export type Availability = { free: number; coming: number };

export function availabilityOf(lots: Iterable<Lot>, uses: Map<string, LotUse>): Map<string, Availability> {
  const byVariant = new Map<string, Availability>();
  for (const lot of lots) {
    const free = Math.max(0, freeOf(lot, uses.get(lot.key)));
    if (free === 0) continue;
    const entry = byVariant.get(lot.variantId) ?? { free: 0, coming: 0 };
    entry[lot.arrived ? "free" : "coming"] += free;
    byVariant.set(lot.variantId, entry);
  }
  return byVariant;
}

/**
 * What the shop still owns of its lots — on the shelf, spoken for, on its way — in pieces and at their cost,
 * and the part of that cost which is still on its way.
 */
export function ownedStock(lots: Iterable<Lot>, uses: Map<string, LotUse>): { valueGel: number; comingGel: number; pieces: number } {
  let value = 0;
  let coming = 0;
  let pieces = 0;
  for (const lot of lots) {
    const use = uses.get(lot.key) ?? NO_USE;
    const owned = lot.quantity - use.sold - use.lost;
    if (owned <= 0) continue;
    pieces += owned;
    // In tetri, lot by lot: sums of rounded lari would drift.
    value += Math.round(owned * lot.unitCostGel * 100);
    if (!lot.arrived) coming += Math.round(owned * lot.unitCostGel * 100);
  }
  return { valueGel: value / 100, comingGel: coming / 100, pieces };
}

/** The lots and what has left them, in one wait. */
export async function readStock(db: Db): Promise<{ lots: Map<string, Lot>; uses: Map<string, LotUse> }> {
  const [lots, uses] = await Promise.all([readLots(db), lotUses(db)]);
  return { lots, uses };
}

/**
 * Ids of the variants the shop has a piece of on its shelf, free to sell — all the site ever learns of the
 * shop's stock (`inStock` in `src/lib/catalog-docs.ts`).
 */
export async function shelfVariants(db: Db): Promise<Set<string>> {
  const { lots, uses } = await readStock(db);
  const onShelf = new Set<string>();
  for (const [variantId, { free }] of availabilityOf(lots.values(), uses)) if (free > 0) onShelf.add(variantId);
  return onShelf;
}
