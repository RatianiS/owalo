import type { Collection, Db } from "mongodb";
import type { Locale } from "@/i18n/config";
import { variantGel, type Product, type Selection, type Variant } from "./catalog";
import { errorKind, getDb } from "./mongodb";
import type { CustomerInput, OrderSource, OrderStatus } from "./order-types";

// Orders as the shop keeps them in MongoDB: priced from the catalogue, numbered and stored. The `orders`
// collection holds both kinds — what visitors send from the site and what the shop writes down by hand in
// the admin panel (`src/lib/admin/orders.ts`) — in one shape and under one run of numbers.

/**
 * One line of an order: the variant as the catalogue described it on the day, and how many of it. It is a
 * copy, not a reference: whatever happens to the product afterwards — renamed, repriced, deleted — the
 * order goes on saying what was sold and for how much.
 */
export type OrderLine = {
  /** Names the line within its order. Lines the site's form stored before the admin panel existed have none. */
  lineId?: string;
  handle: string;
  sku: string;
  /** The variant's id in the catalogue, where the line was picked in the admin panel. */
  variantId?: string;
  /** Model name as Owala writes it, e.g. "FreeSip® Sway". */
  title: string;
  /** Every option of the variant, colour included: `{ Color: "Denim", Size: "24oz" }`. */
  options: Selection;
  /** Owala's regular price of one piece in USD; none for what the shop added to the catalogue by hand. */
  usd?: number;
  /** What one piece was sold for, in lari. */
  gel: number;
  /** The catalogue's price of one piece on the day, where the shop sold it for another. */
  listGel?: number;
  quantity: number;
  /** Price of the whole line in lari. */
  lineGel: number;
  /** Main photo: a path for `imageUrl()`. */
  image: string;
};

/**
 * An order as it lies in the `orders` collection. The visitor's IP address and browser are left out on purpose:
 * the shop needs neither to deliver a bottle.
 */
export type StoredOrder = {
  /** Human-friendly and unique, e.g. "OS-1042". */
  number: string;
  /** The running count behind the number. */
  seq: number;
  createdAt: Date;
  /** Where the shop is with the order; one from the site starts as "new". */
  status: OrderStatus;
  /** Orders stored before the admin panel existed say nothing: they came from the site. */
  source?: OrderSource;
  /** The language the visitor ordered in; a sale written down by hand has none. */
  locale?: Locale;
  /** For a sale written down by hand only the name and the phone are asked; the rest is empty. */
  customer: CustomerInput;
  items: OrderLine[];
  totalGel: number;
  /** Pieces, all lines together. */
  totalItems: number;

  // — the shop's own bookkeeping, kept in the admin panel —
  /** What the buyer has paid so far, in lari. */
  paidGel?: number;
  /** What is still owed: the total less what was paid, never below nothing. Stored, so that sums need no arithmetic. */
  remainingGel?: number;
  /** The day of the sale, at midnight UTC. An order from the site has its `createdAt`. */
  orderedAt?: Date;
  /** The day the goods are expected to arrive, at midnight UTC; null while nobody knows. */
  expectedAt?: Date | null;
  /** The shop's own note — not the customer's comment, which is `customer.note`. */
  note?: string;
  /** Every status the order has had, oldest first. */
  statusHistory?: { status: OrderStatus; at: Date }[];
  /** When it last became "sold". */
  completedAt?: Date | null;
  updatedAt?: Date;
};

/** A line of the cart once it has been found in the catalogue. */
export type OrderedVariant = { product: Product; variant: Variant; quantity: number };

export type OrderDraft = {
  locale: Locale;
  /** Checked and trimmed. */
  customer: CustomerInput;
  lines: OrderedVariant[];
};

export const ORDERS = "orders";
const COUNTERS = "counters";

type Counter = { _id: string; seq: number };

/** What the running count `seq` reads as on an order: 42 → "OS-1042". */
export function orderNumber(seq: number): string {
  return `OS-${1000 + seq}`;
}

/** Settled once the indexes exist; cleared when creating them failed, so that the next order tries again. */
let indexes: Promise<void> | undefined;

/** Makes sure, once per process, that the collection has its indexes. Creating one that exists changes nothing. */
export function ensureIndexes(orders: Collection<StoredOrder>): Promise<void> {
  indexes ??= orders
    .createIndexes([
      // The counter hands every number out once; the index is the second lock on that door.
      { key: { number: 1 }, unique: true },
      // Newest first: the way a list of orders is read.
      { key: { createdAt: -1 } },
    ])
    .then(
      () => undefined,
      (error: unknown) => {
        // An order is worth more than an index: this one goes through without.
        indexes = undefined;
        console.error(`[orders] indexes not created: ${errorKind(error)}`);
      },
    );
  return indexes;
}

/**
 * The next order's running count, from the counter that bears the collection's name. One atomic step in the
 * database, so that two orders never share a number — on whichever server instances they arrive.
 */
export async function nextSeq(db: Db): Promise<number> {
  const counter = await db
    .collection<Counter>(COUNTERS)
    .findOneAndUpdate({ _id: ORDERS }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  if (!counter) throw new Error("The order counter returned nothing");
  return counter.seq;
}

/**
 * Prices an order from the catalogue — a price is never taken from the browser — numbers it and stores it.
 * Rejects when it could not be stored; `isDatabaseDown` tells an unreachable database from any other reason.
 */
export async function createOrder({ locale, customer, lines }: OrderDraft): Promise<StoredOrder> {
  const items = lines.map(({ product, variant, quantity }): OrderLine => {
    const gel = variantGel(variant);
    return {
      handle: product.handle,
      sku: variant.sku,
      variantId: variant.id,
      title: product.title,
      options: { ...variant.options },
      ...(variant.usd !== undefined && { usd: variant.usd }),
      gel,
      quantity,
      lineGel: gel * quantity,
      image: variant.image,
    };
  });

  const db = await getDb();
  const orders = db.collection<StoredOrder>(ORDERS);
  await ensureIndexes(orders);
  const seq = await nextSeq(db);

  const createdAt = new Date();
  const totalGel = items.reduce((sum, item) => sum + item.lineGel, 0);
  const order: StoredOrder = {
    number: orderNumber(seq),
    seq,
    createdAt,
    status: "new",
    source: "site",
    locale,
    customer,
    items,
    totalGel,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    // Nothing is paid on the site: the admin panel's sums count the whole of it as owed.
    paidGel: 0,
    remainingGel: totalGel,
    orderedAt: createdAt,
    statusHistory: [{ status: "new", at: createdAt }],
  };
  // The driver adds an `_id` to the object it is given, so it gets a copy; the order handed back stays as typed.
  await orders.insertOne({ ...order });
  return order;
}
