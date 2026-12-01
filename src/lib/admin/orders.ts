import "server-only";
import { ObjectId, type Collection, type Document, type WithId } from "mongodb";
import { productsOf } from "@/lib/catalog-db";
import { priceOf, type ProductDoc, type VariantDoc } from "@/lib/catalog-docs";
import { getDb } from "@/lib/mongodb";
import type { OrderStatus } from "@/lib/order-types";
import { ORDERS, ensureIndexes, newLineId, nextSeq, orderNumber, type OrderLine, type StoredOrder } from "@/lib/orders";
import { lotKey } from "@/lib/stock";
import { byAge, freeOf, readLots, readStock, type Lot, type LotUse, type StockTake } from "@/lib/stock-db";
import { GEORGIA_TIME_ZONE, dayInGeorgia, optionsLabel } from "./format";
import { roundMoney } from "./input";
import { inRange, rangeOf, type Span } from "./period";
import type { AdminOrder } from "./types";

// The shop's orders as the admin panel reads and writes them: the sales it writes down by hand, and — in
// the same collection, shape and run of numbers — what visitors send from the site (`src/lib/orders.ts`).
//
// An order is also where the shop's stock goes out: a line can take its pieces from the lots the shop has
// bought (`src/lib/stock-db.ts`). What a line has taken is written on the line itself, so the order and its
// claim on the stock are one document and are stored in one step.
//
// Like the products' functions, these trust what they are given: the server actions check what a browser
// sent and who is signed in (`src/app/admin/orders/actions.ts`).

async function ordersCollection(): Promise<Collection<StoredOrder>> {
  return (await getDb()).collection<StoredOrder>(ORDERS);
}

/** What names a line within its order: its own id — or, for a line stored before lines had one, its place. */
const lineKey = (line: OrderLine, index: number) => line.lineId ?? `#${index}:${line.handle}:${line.sku}`;

/** An order for the panel's screens; the lots say what the pieces it took from the stock cost. */
function toAdminOrder(doc: WithId<StoredOrder>, lots: Map<string, Lot>): AdminOrder {
  const paidGel = doc.paidGel ?? 0;
  const deliveryGel = doc.deliveryGel ?? 0;
  let fromStock = 0;
  let costed = 0;
  let cost = 0;
  const items = doc.items.map((line, index) => {
    let taken = 0;
    let lineCost = 0;
    for (const take of line.stock ?? []) {
      taken += take.quantity;
      const lot = lots.get(lotKey(take.purchaseId, take.lineId));
      if (!lot) continue;
      costed += take.quantity;
      lineCost += take.quantity * lot.unitCostGel;
    }
    fromStock += taken;
    cost += lineCost;
    return {
      key: lineKey(line, index),
      handle: line.handle,
      sku: line.sku,
      variantId: line.variantId ?? null,
      title: line.title,
      label: optionsLabel(line.options),
      image: line.image,
      gel: line.gel,
      quantity: line.quantity,
      lineGel: line.lineGel,
      fromStock: taken,
      costGel: roundMoney(lineCost),
    };
  });
  const costGel = roundMoney(cost);
  return {
    id: doc._id.toHexString(),
    number: doc.number,
    source: doc.source ?? "site",
    status: doc.status,
    customerName: doc.customer.name,
    customerPhone: doc.customer.phone,
    customerCity: doc.customer.city,
    customerAddress: doc.customer.address,
    customerNote: doc.customer.note,
    items,
    totalGel: doc.totalGel,
    itemsGel: roundMoney(doc.totalGel - deliveryGel),
    deliveryGel,
    totalItems: doc.totalItems,
    paidGel,
    remainingGel: doc.remainingGel ?? Math.max(0, roundMoney(doc.totalGel - paidGel)),
    fromStock,
    costGel,
    // A profit is only said once every piece has a cost: half a cost would make it look twice as good.
    profitGel: doc.totalItems > 0 && costed >= doc.totalItems ? roundMoney(doc.totalGel - costGel) : null,
    // A day picked in the panel is stored as its midnight in UTC, an order from the site with its moment:
    // read on Georgia's clock, both give the right day.
    orderedAt: dayInGeorgia(doc.orderedAt ?? doc.createdAt),
    expectedAt: doc.expectedAt ? dayInGeorgia(doc.expectedAt) : null,
    completedAt: doc.status === "sold" ? dayInGeorgia(doc.completedAt ?? doc.orderedAt ?? doc.createdAt) : null,
    note: doc.note ?? "",
  };
}

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────

/** The newest orders, at most `limit` of them (null: all), and how many there are in all. */
export async function listOrders(limit: number | null): Promise<{ orders: AdminOrder[]; total: number }> {
  const db = await getDb();
  const orders = db.collection<StoredOrder>(ORDERS);
  const newest = orders.find({}).sort({ seq: -1 });
  const [docs, total, lots] = await Promise.all([
    (limit === null ? newest : newest.limit(limit)).toArray(),
    orders.estimatedDocumentCount(),
    readLots(db),
  ]);
  return { orders: docs.map((doc) => toAdminOrder(doc, lots)), total };
}

export async function getOrder(id: ObjectId): Promise<AdminOrder | null> {
  const db = await getDb();
  const [doc, lots] = await Promise.all([db.collection<StoredOrder>(ORDERS).findOne({ _id: id }), readLots(db)]);
  return doc ? toAdminOrder(doc, lots) : null;
}

// ── stock ────────────────────────────────────────────────────────────────────────────────────────────────

/** What a line of an order asks of the shop's stock. */
type Demand = {
  /** The variant it sells; a line that never kept one can take nothing. */
  variantId: string | undefined;
  quantity: number;
  /** Whether its pieces come out of the stock, as far as there are any. */
  stock: boolean;
  /** What it holds already. */
  had: StockTake[];
};

/**
 * Hands the shop's stock out to the lines of one order. A line that asks for stock keeps the pieces it holds
 * already, as far as it still wants them; what it lacks comes from the lots of its variant that have pieces
 * free — what stands on the shelf before what is on its way, the oldest first — as far as they reach. A line
 * that does not ask holds nothing. `own`: the pieces the order holds as it is stored, by lot — to this order
 * they are free.
 */
function takeStock(demands: Demand[], lots: Map<string, Lot>, uses: Map<string, LotUse>, own: Map<string, number>): StockTake[][] {
  const free = new Map<string, number>();
  const freeIn = (lot: Lot) => free.get(lot.key) ?? freeOf(lot, uses.get(lot.key)) + (own.get(lot.key) ?? 0);
  const need = demands.map((demand) => (demand.stock && demand.variantId ? demand.quantity : 0));
  const taken = demands.map(() => new Map<string, number>());

  const give = (index: number, lot: Lot, wanted: number) => {
    const quantity = Math.min(wanted, need[index], freeIn(lot));
    if (quantity <= 0) return;
    free.set(lot.key, freeIn(lot) - quantity);
    need[index] -= quantity;
    taken[index].set(lot.key, (taken[index].get(lot.key) ?? 0) + quantity);
  };

  // First what every line holds already: no line loses its pieces to a neighbour that asks for more.
  demands.forEach((demand, index) => {
    for (const take of demand.had) {
      const lot = lots.get(lotKey(take.purchaseId, take.lineId));
      if (lot && lot.variantId === demand.variantId) give(index, lot, take.quantity);
    }
  });
  // Then what is still lacking.
  const inOrder = [...lots.values()].sort(byAge);
  demands.forEach((demand, index) => {
    for (const lot of inOrder) {
      if (need[index] === 0) break;
      if (lot.variantId === demand.variantId) give(index, lot, need[index]);
    }
  });

  return taken.map((byLot) =>
    [...byLot].flatMap(([key, quantity]) => {
      const lot = lots.get(key);
      return lot ? [{ purchaseId: new ObjectId(lot.purchaseId), lineId: lot.lineId, quantity }] : [];
    }),
  );
}

/** How many pieces a list of lines holds of each lot. */
function heldBy(items: Pick<OrderLine, "stock">[]): Map<string, number> {
  const held = new Map<string, number>();
  for (const item of items) {
    for (const take of item.stock ?? []) {
      const key = lotKey(take.purchaseId, take.lineId);
      held.set(key, (held.get(key) ?? 0) + take.quantity);
    }
  }
  return held;
}

const sameHold = (a: Map<string, number>, b: Map<string, number>) => a.size === b.size && [...a].every(([key, quantity]) => b.get(key) === quantity);

// ── writing ──────────────────────────────────────────────────────────────────────────────────────────────

/** A line of an order to be saved: one the order has already (`key`), or a variant to copy from the catalogue. */
export type DraftLine = ({ key: string } | { handle: string; variantId: string }) & {
  quantity: number;
  gel: number;
  /** Take its pieces from the shop's stock, as far as there are any. */
  stock: boolean;
};

/** An order to be saved, checked and cleaned by the server action. */
export type OrderDraft = {
  /** Null: a new order. */
  id: ObjectId | null;
  customerName: string;
  customerPhone: string;
  lines: DraftLine[];
  /** What the buyer pays for delivery, on top of the lines. */
  deliveryGel: number;
  paidGel: number;
  status: OrderStatus;
  /** Days, at midnight UTC. */
  orderedAt: Date;
  expectedAt: Date | null;
  /** For a sold order: the day it was handed over. Null: the day it has already, or today. */
  completedAt: Date | null;
  note: string;
};

/** Why an order could not be saved. */
export type OrderProblem =
  /** The order to change is gone. */
  | "notFound"
  /** A line names a product or a variant the catalogue no longer has — or a line the order does not have. */
  | "missingProduct"
  /** "new" is what an order from the site starts as; nothing is moved back to it or written down as it. */
  | "badStatus";

/** What a sale says beside its lines: the buyer, the money, the days, the status and the shop's note. */
export type OrderHead = Omit<OrderDraft, "id" | "lines">;

/**
 * A line of a sale for a variant as the catalogue has it today: its name, its options, its photo and its
 * prices are copied, so that the order goes on saying what was sold whatever becomes of the product.
 */
export function catalogueLine(product: Pick<ProductDoc, "handle" | "title" | "discountPercent">, variant: VariantDoc, gel: number, quantity: number): OrderLine {
  const listGel = priceOf(variant, product)?.gel;
  return {
    lineId: newLineId(),
    handle: product.handle,
    sku: variant.sku,
    variantId: variant.id,
    title: product.title,
    options: { ...variant.options },
    ...(variant.usd !== undefined && { usd: variant.usd }),
    gel,
    ...(listGel !== undefined && listGel !== gel && { listGel }),
    quantity,
    lineGel: roundMoney(gel * quantity),
    image: variant.image,
  };
}

/** The lines of an order, its sums and what the shop wrote about it: stored anew every time the order is saved. */
function accountsOf(head: OrderHead, items: OrderLine[], now: Date) {
  const totalGel = roundMoney(items.reduce((sum, item) => sum + item.lineGel, 0) + head.deliveryGel);
  return {
    items,
    totalGel,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    deliveryGel: head.deliveryGel,
    paidGel: head.paidGel,
    remainingGel: Math.max(0, roundMoney(totalGel - head.paidGel)),
    status: head.status,
    orderedAt: head.orderedAt,
    expectedAt: head.expectedAt,
    note: head.note,
    updatedAt: now,
  };
}

/**
 * A sale written down by hand, as it is stored the first time — with the lines it is given and the number
 * its running count makes. One sold from the start counts on the day the form names, else on this moment.
 * The order form stores a new sale as this, and so does the purchase form, for the sale a purchase was made
 * for (`src/lib/admin/purchases.ts`).
 */
export function newOrderDoc(head: OrderHead, items: OrderLine[], seq: number, now: Date): StoredOrder {
  return {
    number: orderNumber(seq),
    seq,
    createdAt: now,
    source: "admin",
    customer: { name: head.customerName, phone: head.customerPhone, city: "", address: "", note: "" },
    ...accountsOf(head, items, now),
    statusHistory: [{ status: head.status, at: now }],
    completedAt: head.status === "sold" ? (head.completedAt ?? now) : null,
  };
}

/**
 * Saves a sale. A line the order has already keeps what it recorded of the product on the day — its name,
 * its options, its photo — whatever has happened to the product since; only how many and for how much can
 * change. A line added now copies the product from the catalogue as it is today.
 *
 * A line that asks for it takes its pieces from the shop's stock (`takeStock`); a cancelled order takes none
 * and lets go of what it held. `stockChanged`: the order holds other pieces than before — the shop's stock
 * is other than it was.
 */
export async function saveOrder(draft: OrderDraft): Promise<{ id: string; number: string; stockChanged: boolean } | OrderProblem> {
  const db = await getDb();
  const orders = db.collection<StoredOrder>(ORDERS);
  const added = draft.lines.filter((line): line is DraftLine & { handle: string; variantId: string } => "handle" in line);
  const wantsStock = draft.status !== "cancelled" && draft.lines.some((line) => line.stock);

  // The order as it stands, the products of the new lines and the stock are asked for side by side: one wait.
  const [existing, products, stock] = await Promise.all([
    draft.id ? orders.findOne({ _id: draft.id }) : null,
    added.length > 0
      ? productsOf(db)
          .find({ handle: { $in: [...new Set(added.map((line) => line.handle))] } }, { projection: { _id: 0, "variants.gallery": 0 } })
          .toArray()
      : [],
    wantsStock ? readStock(db) : null,
  ]);
  if (draft.id && !existing) return "notFound";
  if (draft.status === "new" && existing?.status !== "new") return "badStatus";

  const recorded = new Map((existing?.items ?? []).map((line, index) => [lineKey(line, index), line]));
  const lines: OrderLine[] = [];
  const demands: Demand[] = [];
  for (const line of draft.lines) {
    if ("key" in line) {
      const before = recorded.get(line.key);
      if (!before) return "missingProduct";
      const { stock: had = [], ...kept } = before;
      lines.push({ ...kept, lineId: before.lineId ?? newLineId(), gel: line.gel, quantity: line.quantity, lineGel: roundMoney(line.gel * line.quantity) });
      demands.push({ variantId: before.variantId, quantity: line.quantity, stock: line.stock, had });
      continue;
    }
    const product = products.find((doc) => doc.handle === line.handle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant) return "missingProduct";
    lines.push(catalogueLine(product, variant, line.gel, line.quantity));
    demands.push({ variantId: variant.id, quantity: line.quantity, stock: line.stock, had: [] });
  }

  const held = heldBy(existing?.items ?? []);
  const takes = stock ? takeStock(demands, stock.lots, stock.uses, held) : demands.map(() => []);
  const items = lines.map((line, index): OrderLine => (takes[index].length > 0 ? { ...line, stock: takes[index] } : line));

  const now = new Date();
  const stockChanged = !sameHold(held, heldBy(items));

  if (existing) {
    const moved = existing.status !== draft.status;
    // The day a sale counts on: the one the form names; else the one it has; else the moment it is said to be sold.
    const completedAt = draft.status !== "sold" ? null : (draft.completedAt ?? (existing.status === "sold" ? existing.completedAt : null) ?? now);
    await orders.updateOne(
      { _id: existing._id },
      {
        $set: {
          ...accountsOf(draft, items, now),
          // Where to deliver and the customer's own comment — what the site's form asked — stay as they are.
          "customer.name": draft.customerName,
          "customer.phone": draft.customerPhone,
          completedAt,
        },
        ...(moved && { $push: { statusHistory: { status: draft.status, at: now } } }),
      },
    );
    return { id: existing._id.toHexString(), number: existing.number, stockChanged };
  }

  await ensureIndexes(orders);
  const order = newOrderDoc(draft, items, await nextSeq(db), now);
  // The driver adds an `_id` to the object it is given, so it gets a copy.
  const inserted = await orders.insertOne({ ...order });
  return { id: inserted.insertedId.toHexString(), number: order.number, stockChanged };
}

/**
 * Moves an order to another status. One that is cancelled lets go of the pieces it held: they are the shop's
 * free stock again, in the lots they came from. Null where the id names no order.
 */
export async function setOrderStatus(id: ObjectId, status: OrderStatus): Promise<{ stockChanged: boolean } | null> {
  const orders = await ordersCollection();
  const now = new Date();
  const before = await orders.findOneAndUpdate(
    { _id: id, status: { $ne: status } },
    {
      $set: { status, completedAt: status === "sold" ? now : null, updatedAt: now },
      $push: { statusHistory: { status, at: now } },
      ...(status === "cancelled" && { $unset: { "items.$[].stock": "" } }),
    },
    { returnDocument: "before", projection: { "items.stock": 1 } },
  );
  if (before) return { stockChanged: status === "cancelled" && before.items.some((item) => (item.stock?.length ?? 0) > 0) };
  // Nothing moved: the order is there and has the status already — or it is not there at all.
  return (await orders.countDocuments({ _id: id }, { limit: 1 })) > 0 ? { stockChanged: false } : null;
}

/**
 * Deletes an order for good — for what was written down by mistake. A sale that fell through is cancelled
 * instead. The pieces it held go with it: they are free again. Null where the id names no order.
 */
export async function removeOrder(id: ObjectId): Promise<{ stockChanged: boolean } | null> {
  const removed = await (await ordersCollection()).findOneAndDelete({ _id: id }, { projection: { "items.stock": 1 } });
  return removed ? { stockChanged: removed.items.some((item) => (item.stock?.length ?? 0) > 0) } : null;
}

// ── figures ──────────────────────────────────────────────────────────────────────────────────────────────

export type OrderStats = {
  /** Over the period. Money and pieces leave cancelled orders out. */
  summary: {
    orders: number;
    totalGel: number;
    paidGel: number;
    remainingGel: number;
    items: number;
    /** Closed deals… */
    sold: number;
    soldGel: number;
    /** …and those still on their way: new, in progress, delayed. */
    open: number;
    openGel: number;
    delayed: number;
    fresh: number;
    cancelled: number;
  };
  /** Every month of the period that had orders, newest first. */
  months: { month: string; orders: number; totalGel: number; paidGel: number; remainingGel: number; items: number }[];
  /** What was sold over the period, by model, the most pieces first; under each, by variant. */
  products: {
    handle: string;
    title: string;
    image: string;
    quantity: number;
    revenueGel: number;
    variants: { label: string; sku: string; quantity: number; revenueGel: number }[];
  }[];
  /** Open orders with a day of arrival, the nearest first. */
  arrivals: AdminOrder[];
  /** The newest orders. */
  recent: AdminOrder[];
};

type Sums = { orders: number; total: number; paid: number; remaining: number; items: number };

/**
 * Everything the overview shows of the orders, in one question to the database: the sums of the period, its
 * months and what was sold in it — one slice of time for all three (`src/lib/admin/period.ts`) —, and,
 * whatever the period, what is on its way and what came in last.
 */
export async function orderStats(span: Span, today: string): Promise<OrderStats> {
  const moments = inRange(rangeOf(span, today));
  const inPeriod: Document[] = moments ? [{ $match: { when: moments } }] : [];
  const counted: Document[] = [{ $match: { status: { $ne: "cancelled" } } }];
  const paid = { $ifNull: ["$paidGel", 0] };
  const when = (status: OrderStatus | OrderStatus[], value: unknown = 1) => ({
    $sum: { $cond: [Array.isArray(status) ? { $in: ["$status", status] } : { $eq: ["$status", status] }, value, 0] },
  });
  const unlessCancelled = (value: unknown) => ({ $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, value, 0] } });
  const open: OrderStatus[] = ["new", "in_progress", "delayed"];

  const db = await getDb();
  const [[result], lots] = await Promise.all([
    db
      .collection<StoredOrder>(ORDERS)
      .aggregate<{
        summary: (Sums & { sold: number; soldTotal: number; open: number; openTotal: number; delayed: number; fresh: number; cancelled: number })[];
        months: (Sums & { _id: string })[];
        products: { _id: { handle: string; sku: string; options: Record<string, string> }; title: string; image: string; quantity: number; revenue: number }[];
        arrivals: WithId<StoredOrder>[];
        recent: WithId<StoredOrder>[];
      }>([
        {
          // Orders stored before the panel kept accounts have none of these: an order from the site was made
          // on the day it was created, with nothing paid and all of it owed.
          $set: {
            when: { $ifNull: ["$orderedAt", "$createdAt"] },
            paid,
            remaining: { $ifNull: ["$remainingGel", { $max: [0, { $subtract: ["$totalGel", paid] }] }] },
          },
        },
        {
          $facet: {
            summary: [
              ...inPeriod,
              {
                $group: {
                  _id: null,
                  orders: unlessCancelled(1),
                  total: unlessCancelled("$totalGel"),
                  paid: unlessCancelled("$paid"),
                  remaining: unlessCancelled("$remaining"),
                  items: unlessCancelled("$totalItems"),
                  sold: when("sold"),
                  soldTotal: when("sold", "$totalGel"),
                  open: when(open),
                  openTotal: when(open, "$totalGel"),
                  delayed: when("delayed"),
                  fresh: when("new"),
                  cancelled: when("cancelled"),
                },
              },
            ],
            months: [
              ...inPeriod,
              ...counted,
              {
                $group: {
                  _id: { $dateToString: { date: "$when", format: "%Y-%m", timezone: GEORGIA_TIME_ZONE } },
                  orders: { $sum: 1 },
                  total: { $sum: "$totalGel" },
                  paid: { $sum: "$paid" },
                  remaining: { $sum: "$remaining" },
                  items: { $sum: "$totalItems" },
                },
              },
              { $sort: { _id: -1 } },
              { $limit: 36 },
            ],
            products: [
              ...inPeriod,
              ...counted,
              { $unwind: "$items" },
              {
                $group: {
                  _id: { handle: "$items.handle", sku: "$items.sku", options: "$items.options" },
                  title: { $last: "$items.title" },
                  image: { $last: "$items.image" },
                  quantity: { $sum: "$items.quantity" },
                  revenue: { $sum: "$items.lineGel" },
                },
              },
              { $sort: { quantity: -1, revenue: -1 } },
              { $limit: 2000 },
            ],
            arrivals: [{ $match: { status: { $in: open }, expectedAt: { $type: "date" } } }, { $sort: { expectedAt: 1 } }, { $limit: 6 }],
            recent: [{ $sort: { seq: -1 } }, { $limit: 5 }],
          },
        },
      ])
      .toArray(),
    readLots(db),
  ]);

  const sums = result?.summary[0];
  const byModel = new Map<string, OrderStats["products"][number]>();
  for (const row of result?.products ?? []) {
    const model = byModel.get(row._id.handle) ?? { handle: row._id.handle, title: row.title, image: row.image, quantity: 0, revenueGel: 0, variants: [] };
    model.quantity += row.quantity;
    model.revenueGel = roundMoney(model.revenueGel + row.revenue);
    model.variants.push({ label: optionsLabel(row._id.options ?? {}), sku: row._id.sku, quantity: row.quantity, revenueGel: roundMoney(row.revenue) });
    byModel.set(row._id.handle, model);
  }

  return {
    summary: {
      orders: sums?.orders ?? 0,
      totalGel: roundMoney(sums?.total ?? 0),
      paidGel: roundMoney(sums?.paid ?? 0),
      remainingGel: roundMoney(sums?.remaining ?? 0),
      items: sums?.items ?? 0,
      sold: sums?.sold ?? 0,
      soldGel: roundMoney(sums?.soldTotal ?? 0),
      open: sums?.open ?? 0,
      openGel: roundMoney(sums?.openTotal ?? 0),
      delayed: sums?.delayed ?? 0,
      fresh: sums?.fresh ?? 0,
      cancelled: sums?.cancelled ?? 0,
    },
    months: (result?.months ?? []).map((month) => ({
      month: month._id,
      orders: month.orders,
      totalGel: roundMoney(month.total),
      paidGel: roundMoney(month.paid),
      remainingGel: roundMoney(month.remaining),
      items: month.items,
    })),
    products: [...byModel.values()].sort((a, b) => b.quantity - a.quantity || b.revenueGel - a.revenueGel),
    arrivals: (result?.arrivals ?? []).map((doc) => toAdminOrder(doc, lots)),
    recent: (result?.recent ?? []).map((doc) => toAdminOrder(doc, lots)),
  };
}
