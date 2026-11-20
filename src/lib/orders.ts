import type { Collection, Db } from "mongodb";
import type { Locale } from "@/i18n/config";
import { variantGel, type Product, type Selection, type Variant } from "./catalog";
import { errorKind, getDb } from "./mongodb";
import type { CustomerInput } from "./order-types";

// Orders as the shop keeps them in MongoDB: priced from the catalogue, numbered and stored.

/** One line of an order: the variant as the catalogue described it on the day, and how many of it. */
export type OrderLine = {
  handle: string;
  sku: string;
  /** Model name as Owala writes it, e.g. "FreeSip® Sway". */
  title: string;
  /** Every option of the variant, colour included: `{ Color: "Denim", Size: "24oz" }`. */
  options: Selection;
  /** Owala's regular price of one piece in USD. */
  usd: number;
  /** The shop's price of one piece in lari. */
  gel: number;
  quantity: number;
  /** Price of the whole line in lari. */
  lineGel: number;
  /** Main photo: a path for `imageUrl()`. */
  image: string;
};

/** How telling the owner on Messenger ended: "skipped" when no push is set up, "failed" with the reason why. */
export type MessengerOutcome = { status: "sent" } | { status: "skipped" } | { status: "failed"; reason: string };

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
  /** Where the shop is with the order; every order starts as "new". */
  status: "new";
  /** The language the visitor ordered in. */
  locale: Locale;
  customer: CustomerInput;
  items: OrderLine[];
  totalGel: number;
  /** Pieces, all lines together. */
  totalItems: number;
  notification: {
    /** "pending" from the moment the order is stored until the owner has been told — or could not be. */
    messenger: "pending" | MessengerOutcome["status"];
    /** Why the message failed, e.g. "window_closed"; the reasons are listed in `lib/messenger.ts`. */
    messengerReason?: string;
    /** When the attempt ended. */
    messengerAt?: Date;
  };
};

/** A line of the cart once it has been found in the catalogue. */
export type OrderedVariant = { product: Product; variant: Variant; quantity: number };

export type OrderDraft = {
  locale: Locale;
  /** Checked and trimmed. */
  customer: CustomerInput;
  lines: OrderedVariant[];
};

const ORDERS = "orders";
const COUNTERS = "counters";

type Counter = { _id: string; seq: number };

/** Settled once the indexes exist; cleared when creating them failed, so that the next order tries again. */
let indexes: Promise<void> | undefined;

/** Makes sure, once per process, that the collection has its indexes. Creating one that exists changes nothing. */
function ensureIndexes(orders: Collection<StoredOrder>): Promise<void> {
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
async function nextSeq(db: Db): Promise<number> {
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
      title: product.title,
      options: { ...variant.options },
      usd: variant.usd,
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

  const order: StoredOrder = {
    number: `OS-${1000 + seq}`,
    seq,
    createdAt: new Date(),
    status: "new",
    locale,
    customer,
    items,
    totalGel: items.reduce((sum, item) => sum + item.lineGel, 0),
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    notification: { messenger: "pending" },
  };
  // The driver adds an `_id` to the object it is given, so it gets a copy; the order handed back stays as typed.
  await orders.insertOne({ ...order });
  return order;
}

/** Notes on a stored order how telling the owner went. */
export async function recordNotification(number: string, outcome: MessengerOutcome): Promise<void> {
  const db = await getDb();
  await db.collection<StoredOrder>(ORDERS).updateOne(
    { number },
    {
      $set: {
        notification: {
          messenger: outcome.status,
          ...(outcome.status === "failed" && { messengerReason: outcome.reason }),
          messengerAt: new Date(),
        },
      },
    },
  );
}
