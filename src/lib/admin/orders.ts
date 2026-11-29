import "server-only";
import { randomBytes } from "node:crypto";
import type { Collection, Document, ObjectId, WithId } from "mongodb";
import { productsOf } from "@/lib/catalog-db";
import { priceOf } from "@/lib/catalog-docs";
import { getDb } from "@/lib/mongodb";
import type { OrderStatus } from "@/lib/order-types";
import { ORDERS, ensureIndexes, nextSeq, orderNumber, type OrderLine, type StoredOrder } from "@/lib/orders";
import { GEORGIA_TIME_ZONE, GEORGIA_UTC_OFFSET_HOURS, dayInGeorgia, optionsLabel } from "./format";
import { roundMoney } from "./input";
import type { AdminOrder } from "./types";

// The shop's orders as the admin panel reads and writes them: the sales it writes down by hand, and — in
// the same collection, shape and run of numbers — what visitors send from the site (`src/lib/orders.ts`).
//
// Like the products' functions, these trust what they are given: the server actions check what a browser
// sent and who is signed in (`src/app/admin/orders/actions.ts`).

async function ordersCollection(): Promise<Collection<StoredOrder>> {
  return (await getDb()).collection<StoredOrder>(ORDERS);
}

/** What names a line within its order: its own id — or, for a line stored before lines had one, its place. */
const lineKey = (line: OrderLine, index: number) => line.lineId ?? `#${index}:${line.handle}:${line.sku}`;

function toAdminOrder(doc: WithId<StoredOrder>): AdminOrder {
  const paidGel = doc.paidGel ?? 0;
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
    items: doc.items.map((line, index) => ({
      key: lineKey(line, index),
      handle: line.handle,
      sku: line.sku,
      title: line.title,
      label: optionsLabel(line.options),
      image: line.image,
      gel: line.gel,
      quantity: line.quantity,
      lineGel: line.lineGel,
    })),
    totalGel: doc.totalGel,
    totalItems: doc.totalItems,
    paidGel,
    remainingGel: doc.remainingGel ?? Math.max(0, roundMoney(doc.totalGel - paidGel)),
    // A day picked in the panel is stored as its midnight in UTC, an order from the site with its moment:
    // read on Georgia's clock, both give the right day.
    orderedAt: dayInGeorgia(doc.orderedAt ?? doc.createdAt),
    expectedAt: doc.expectedAt ? dayInGeorgia(doc.expectedAt) : null,
    note: doc.note ?? "",
  };
}

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────

/** The newest orders, at most `limit` of them (null: all), and how many there are in all. */
export async function listOrders(limit: number | null): Promise<{ orders: AdminOrder[]; total: number }> {
  const orders = await ordersCollection();
  const newest = orders.find({}).sort({ seq: -1 });
  const [docs, total] = await Promise.all([(limit === null ? newest : newest.limit(limit)).toArray(), orders.estimatedDocumentCount()]);
  return { orders: docs.map(toAdminOrder), total };
}

export async function getOrder(id: ObjectId): Promise<AdminOrder | null> {
  const doc = await (await ordersCollection()).findOne({ _id: id });
  return doc ? toAdminOrder(doc) : null;
}

// ── writing ──────────────────────────────────────────────────────────────────────────────────────────────

/** A line of an order to be saved: one the order has already (`key`), or a variant to copy from the catalogue. */
export type DraftLine = ({ key: string } | { handle: string; variantId: string }) & { quantity: number; gel: number };

/** An order to be saved, checked and cleaned by the server action. */
export type OrderDraft = {
  /** Null: a new order. */
  id: ObjectId | null;
  customerName: string;
  customerPhone: string;
  lines: DraftLine[];
  paidGel: number;
  status: OrderStatus;
  /** Days, at midnight UTC. */
  orderedAt: Date;
  expectedAt: Date | null;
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

const newLineId = () => randomBytes(5).toString("hex");

/**
 * Saves a sale. A line the order has already keeps what it recorded of the product on the day — its name,
 * its options, its photo — whatever has happened to the product since; only how many and for how much can
 * change. A line added now copies the product from the catalogue as it is today.
 */
export async function saveOrder(draft: OrderDraft): Promise<{ id: string; number: string } | OrderProblem> {
  const db = await getDb();
  const orders = db.collection<StoredOrder>(ORDERS);
  const added = draft.lines.filter((line): line is DraftLine & { handle: string; variantId: string } => "handle" in line);

  // The order as it stands and the products of the new lines are asked for side by side: one wait, not two.
  const [existing, products] = await Promise.all([
    draft.id ? orders.findOne({ _id: draft.id }) : null,
    added.length > 0
      ? productsOf(db)
          .find({ handle: { $in: [...new Set(added.map((line) => line.handle))] } }, { projection: { _id: 0, "variants.gallery": 0 } })
          .toArray()
      : [],
  ]);
  if (draft.id && !existing) return "notFound";
  if (draft.status === "new" && existing?.status !== "new") return "badStatus";

  const recorded = new Map((existing?.items ?? []).map((line, index) => [lineKey(line, index), line]));
  const items: OrderLine[] = [];
  for (const line of draft.lines) {
    const lineGel = roundMoney(line.gel * line.quantity);
    if ("key" in line) {
      const before = recorded.get(line.key);
      if (!before) return "missingProduct";
      items.push({ ...before, lineId: before.lineId ?? newLineId(), gel: line.gel, quantity: line.quantity, lineGel });
      continue;
    }
    const product = products.find((doc) => doc.handle === line.handle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant) return "missingProduct";
    const listGel = priceOf(variant, product)?.gel;
    items.push({
      lineId: newLineId(),
      handle: product.handle,
      sku: variant.sku,
      variantId: variant.id,
      title: product.title,
      options: { ...variant.options },
      ...(variant.usd !== undefined && { usd: variant.usd }),
      gel: line.gel,
      ...(listGel !== undefined && listGel !== line.gel && { listGel }),
      quantity: line.quantity,
      lineGel,
      image: variant.image,
    });
  }

  const now = new Date();
  const totalGel = roundMoney(items.reduce((sum, item) => sum + item.lineGel, 0));
  const fields = {
    items,
    totalGel,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    paidGel: draft.paidGel,
    remainingGel: Math.max(0, roundMoney(totalGel - draft.paidGel)),
    status: draft.status,
    orderedAt: draft.orderedAt,
    expectedAt: draft.expectedAt,
    note: draft.note,
    updatedAt: now,
  };

  if (existing) {
    const moved = existing.status !== draft.status;
    await orders.updateOne(
      { _id: existing._id },
      {
        $set: {
          ...fields,
          // Where to deliver and the customer's own comment — what the site's form asked — stay as they are.
          "customer.name": draft.customerName,
          "customer.phone": draft.customerPhone,
          // When the deal was closed; opening it again takes the date away.
          completedAt: draft.status === "sold" ? (moved ? now : (existing.completedAt ?? now)) : null,
        },
        ...(moved && { $push: { statusHistory: { status: draft.status, at: now } } }),
      },
    );
    return { id: existing._id.toHexString(), number: existing.number };
  }

  await ensureIndexes(orders);
  const seq = await nextSeq(db);
  const number = orderNumber(seq);
  const inserted = await orders.insertOne({
    number,
    seq,
    createdAt: now,
    source: "admin",
    customer: { name: draft.customerName, phone: draft.customerPhone, city: "", address: "", note: "" },
    ...fields,
    statusHistory: [{ status: draft.status, at: now }],
    completedAt: draft.status === "sold" ? now : null,
  });
  return { id: inserted.insertedId.toHexString(), number };
}

/** Moves an order to another status; false where the id names none. */
export async function setOrderStatus(id: ObjectId, status: OrderStatus): Promise<boolean> {
  const orders = await ordersCollection();
  const now = new Date();
  const moved = await orders.updateOne(
    { _id: id, status: { $ne: status } },
    { $set: { status, completedAt: status === "sold" ? now : null, updatedAt: now }, $push: { statusHistory: { status, at: now } } },
  );
  // Nothing moved: the order is there and has the status already — or it is not there at all.
  return moved.matchedCount > 0 || (await orders.countDocuments({ _id: id }, { limit: 1 })) > 0;
}

/** Deletes an order for good — for what was written down by mistake. A sale that fell through is cancelled instead. */
export async function removeOrder(id: ObjectId): Promise<boolean> {
  return (await (await ordersCollection()).deleteOne({ _id: id })).deletedCount > 0;
}

// ── figures ──────────────────────────────────────────────────────────────────────────────────────────────

/** The stretches of time the overview can be asked about. */
export const PERIODS = ["month", "quarter", "year", "all"] as const;
export type Period = (typeof PERIODS)[number];

/** From which moment to which a period runs, on Georgia's clock; null for all of time. `today` is "YYYY-MM-DD". */
function rangeOf(period: Period, today: string): { from: Date; to: Date } | null {
  if (period === "all") return null;
  const [year, month] = today.split("-").map(Number);
  // Midnight in Georgia is four hours before midnight UTC.
  const start = (y: number, m: number) => new Date(Date.UTC(y, m, 1) - GEORGIA_UTC_OFFSET_HOURS * 3_600_000);
  if (period === "year") return { from: start(year, 0), to: start(year + 1, 0) };
  // "quarter" is this month and the two before it.
  return { from: start(year, month - (period === "quarter" ? 3 : 1)), to: start(year, month) };
}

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
 * Everything the overview shows, in one question to the database: the sums of the period, its months and
 * what was sold in it — one slice of time for all three —, and, whatever the period, what is on its way and
 * what came in last.
 */
export async function orderStats(period: Period, today: string): Promise<OrderStats> {
  const range = rangeOf(period, today);
  const inPeriod: Document[] = range ? [{ $match: { when: { $gte: range.from, $lt: range.to } } }] : [];
  const counted: Document[] = [{ $match: { status: { $ne: "cancelled" } } }];
  const paid = { $ifNull: ["$paidGel", 0] };
  const when = (status: OrderStatus | OrderStatus[], value: unknown = 1) => ({
    $sum: { $cond: [Array.isArray(status) ? { $in: ["$status", status] } : { $eq: ["$status", status] }, value, 0] },
  });
  const unlessCancelled = (value: unknown) => ({ $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, value, 0] } });
  const open: OrderStatus[] = ["new", "in_progress", "delayed"];

  const [result] = await (await ordersCollection())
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
    .toArray();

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
    arrivals: (result?.arrivals ?? []).map(toAdminOrder),
    recent: (result?.recent ?? []).map(toAdminOrder),
  };
}
