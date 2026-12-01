import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId, type AnyBulkWriteOperation, type ClientSession, type Db, type WithId } from "mongodb";
import { productsOf } from "@/lib/catalog-db";
import { getDb } from "@/lib/mongodb";
import { ORDERS, ensureIndexes, nextSeq, type OrderLine, type StoredOrder } from "@/lib/orders";
import { landedCosts, lotKey, settledCosts, type CostBasis, type CostKind, type Currency } from "@/lib/stock";
import {
  NO_USE,
  OPEN_STATUSES,
  PURCHASES,
  freeOf,
  lotUses,
  purchasesOf,
  type LotUse,
  type PurchaseCostDoc,
  type PurchaseDoc,
  type PurchaseLineDoc,
} from "@/lib/stock-db";
import { dayInGeorgia, optionsLabel } from "./format";
import { catalogueLine, newOrderDoc, type OrderHead } from "./orders";
import { WITHOUT_GALLERIES } from "./products";
import type { AdminPurchase, LotTake, PurchaseOrderRef, WaitingLine } from "./types";

// The shop's purchases as the admin panel reads and writes them: what was bought, in dollars and at what
// rate, and what it cost to bring over. Each line of a purchase is a lot of the shop's stock
// (`src/lib/stock-db.ts`); what a piece of it cost in full is worked out here, every time the purchase is
// saved, and read from here by everything that counts a profit.
//
// A purchase is either the shop's own — its pieces are free stock — or bought for a buyer: then the sale is
// written down together with it, as an order like any other, and takes its pieces from the purchase.
//
// Like the other stores of the panel, this one trusts what it is given: the server actions check what a
// browser sent and who is signed in (`src/app/admin/stock/actions.ts`).

/** What the running count reads as on a purchase: 4 → "PO-1004". */
function purchaseNumber(seq: number): string {
  return `PO-${1000 + seq}`;
}

const newId = () => randomBytes(5).toString("hex");

const takenOf = (use: LotUse = NO_USE) => use.reserved + use.sold + use.lost;

/** Who holds pieces of a purchase: the orders, and — lot by lot — how many pieces each of them holds. */
type Holders = { orders: PurchaseOrderRef[]; takes: Map<string, LotTake[]> };

/**
 * The orders that hold pieces of the shop's purchases — of the one named, or of all of them —, oldest order
 * first, by the purchase's id. Nothing is kept on the purchase about them: an order says itself which lots
 * its pieces come from, so this is always what the orders say now. A cancelled order holds nothing.
 */
async function readHolders(db: Db, only?: ObjectId): Promise<Map<string, Holders>> {
  const orders = await db
    .collection<StoredOrder>(ORDERS)
    .find(
      { status: { $ne: "cancelled" }, ...(only ? { "items.stock.purchaseId": only } : { items: { $elemMatch: { "stock.0": { $exists: true } } } }) },
      { projection: { number: 1, status: 1, "customer.name": 1, "items.stock": 1 } },
    )
    .sort({ seq: 1 })
    .toArray();

  const holders = new Map<string, Holders>();
  for (const order of orders) {
    // What this order holds: by purchase, by line of it.
    const held = new Map<string, Map<string, number>>();
    for (const item of order.items) {
      for (const take of item.stock ?? []) {
        if (only && !take.purchaseId.equals(only)) continue;
        const purchaseId = take.purchaseId.toHexString();
        const byLine = held.get(purchaseId) ?? new Map<string, number>();
        byLine.set(take.lineId, (byLine.get(take.lineId) ?? 0) + take.quantity);
        held.set(purchaseId, byLine);
      }
    }
    const who = { orderId: order._id.toHexString(), number: order.number, customerName: order.customer.name, status: order.status };
    for (const [purchaseId, byLine] of held) {
      const entry = holders.get(purchaseId) ?? { orders: [], takes: new Map<string, LotTake[]>() };
      holders.set(purchaseId, entry);
      let pieces = 0;
      for (const [lineId, quantity] of byLine) {
        pieces += quantity;
        const key = lotKey(purchaseId, lineId);
        entry.takes.set(key, [...(entry.takes.get(key) ?? []), { ...who, quantity }]);
      }
      entry.orders.push({ id: who.orderId, number: who.number, customerName: who.customerName, status: who.status, pieces });
    }
  }
  return holders;
}

function toAdminPurchase(doc: WithId<PurchaseDoc>, uses: Map<string, LotUse>, holders?: Holders): AdminPurchase {
  return {
    id: doc._id.toHexString(),
    number: doc.number,
    purchasedAt: dayInGeorgia(doc.purchasedAt),
    arrivedAt: doc.arrivedAt ? dayInGeorgia(doc.arrivedAt) : null,
    usdRate: doc.usdRate,
    lines: doc.lines.map((line) => {
      const key = lotKey(doc._id, line.lineId);
      const use = uses.get(key) ?? NO_USE;
      return {
        lineId: line.lineId,
        handle: line.handle,
        variantId: line.variantId,
        sku: line.sku,
        title: line.title,
        label: optionsLabel(line.options),
        image: line.image,
        quantity: line.quantity,
        unitUsd: line.unitUsd,
        goodsGel: line.goodsGel,
        sharedGel: line.sharedGel,
        costGel: line.costGel,
        unitCostGel: line.unitCostGel,
        reserved: use.reserved,
        sold: use.sold,
        lost: use.lost,
        free: freeOf(line, use),
        takes: holders?.takes.get(key) ?? [],
      };
    }),
    costs: doc.costs.map((cost) => ({ ...cost })),
    goodsUsd: doc.goodsUsd,
    goodsGel: doc.goodsGel,
    costsGel: doc.costsGel,
    totalGel: doc.totalGel,
    pieces: doc.pieces,
    note: doc.note,
    orders: holders?.orders ?? [],
  };
}

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────

/** The purchases, newest first: each line with what has become of its pieces, each purchase with the orders it was bought for. */
export async function listPurchases(limit = 300): Promise<AdminPurchase[]> {
  const db = await getDb();
  const [docs, uses, holders] = await Promise.all([purchasesOf(db).find({}).sort({ seq: -1 }).limit(limit).toArray(), lotUses(db), readHolders(db)]);
  return docs.map((doc) => toAdminPurchase(doc, uses, holders.get(doc._id.toHexString())));
}

/** One purchase, and under each of its lines the orders that hold its pieces. */
export async function getPurchase(id: ObjectId): Promise<AdminPurchase | null> {
  const db = await getDb();
  const [doc, uses, holders] = await Promise.all([purchasesOf(db).findOne({ _id: id }), lotUses(db), readHolders(db, id)]);
  return doc ? toAdminPurchase(doc, uses, holders.get(id.toHexString())) : null;
}

/** The rate of the newest purchase: what the form of the next one falls back on when the day's official rate is not to be had. */
export async function lastRate(): Promise<number | null> {
  const [newest] = await purchasesOf(await getDb()).find({}, { projection: { usdRate: 1 } }).sort({ seq: -1 }).limit(1).toArray();
  return newest?.usdRate ?? null;
}

/**
 * The lines of open orders that still lack pieces, oldest order first: what is to be bought, and what the
 * pieces of a purchase can go to. A line stored before lines had an id or kept their variant cannot be told
 * apart from its neighbours, and is left out.
 */
export async function waitingLines(): Promise<WaitingLine[]> {
  const orders = await (await getDb())
    .collection<StoredOrder>(ORDERS)
    .find({ status: { $in: OPEN_STATUSES } }, { projection: { number: 1, "customer.name": 1, orderedAt: 1, createdAt: 1, items: 1 } })
    .sort({ seq: 1 })
    .toArray();
  return orders.flatMap((order) =>
    order.items.flatMap((item) => {
      const short = item.quantity - (item.stock ?? []).reduce((sum, take) => sum + take.quantity, 0);
      if (short <= 0 || !item.lineId || !item.variantId) return [];
      const orderId = order._id.toHexString();
      return {
        key: `${orderId}:${item.lineId}`,
        orderId,
        lineId: item.lineId,
        number: order.number,
        customerName: order.customer.name,
        orderedAt: dayInGeorgia(order.orderedAt ?? order.createdAt),
        variantId: item.variantId,
        handle: item.handle,
        sku: item.sku,
        title: item.title,
        label: optionsLabel(item.options),
        image: item.image,
        short,
      };
    }),
  );
}

// ── writing ──────────────────────────────────────────────────────────────────────────────────────────────

/** A line of a purchase to be saved: one the purchase has already (`lineId`), or a variant to copy from the catalogue. */
export type PurchaseDraftLine = ({ lineId: string } | { handle: string; variantId: string }) & {
  quantity: number;
  unitUsd: number;
  /** The waiting lines of open orders its pieces go to first. */
  serve: { orderId: ObjectId; lineId: string }[];
};

/**
 * The sale a new purchase was made for, to be written down together with it: what an order says beside its
 * lines, and which of the purchase's lines it sells — by their place in `PurchaseDraft.lines` —, how many
 * pieces of each and for how much. A line it does not name, and the pieces of a line it leaves, are the
 * shop's own stock.
 */
export type PurchaseOrderDraft = OrderHead & { lines: { line: number; quantity: number; gel: number }[] };

/** A purchase to be saved, checked and cleaned by the server action. */
export type PurchaseDraft = {
  /** Null: a new purchase. */
  id: ObjectId | null;
  /** Days, at midnight UTC. */
  purchasedAt: Date;
  arrivedAt: Date | null;
  usdRate: number;
  lines: PurchaseDraftLine[];
  /** `auto`: VAT left to the rule — its amount is worked out here, and what is given is ignored. */
  costs: { kind: CostKind; label: string; amount: number; currency: Currency; basis: CostBasis; auto: boolean }[];
  note: string;
  /** Null: the shop's own purchase. */
  order: PurchaseOrderDraft | null;
};

/** Why a purchase could not be saved or deleted. */
export type PurchaseProblem =
  /** The purchase to change is gone. */
  | "notFound"
  /** A line names a variant the catalogue no longer has — or a line the purchase does not have. */
  | "missingProduct"
  /** A line would be left with fewer pieces than orders and losses have already taken out of it. */
  | "taken"
  /** A sale can only be written down together with a new purchase: one that is stored has its orders already. */
  | "orderWithOld"
  /** The sale names a line the purchase does not have, names one twice, or sells more pieces of it than were bought. */
  | "orderLine";

/**
 * Saves a purchase and works out what each of its pieces cost. A line it has already keeps what it recorded
 * of the product; only how many and for how much can change — and never to fewer pieces than have already
 * left it. A line added now copies the product from the catalogue as it is today.
 *
 * A new purchase can bring its sale along (`draft.order`): the order is made of the purchase's own lines and
 * takes its pieces from exactly those lots — not from older stock of the same colour, which stays free —, so
 * that what the sale cost is what this purchase cost.
 *
 * Pieces can also go straight to the open orders that wait for them: each line names the waiting lines it
 * serves, and they take what they lack, in the order given, as far as the line's free pieces reach.
 *
 * The purchase, its sale and what the waiting lines take are stored together or not at all.
 */
export async function savePurchase(draft: PurchaseDraft): Promise<{ id: string; number: string; order: { id: string; number: string } | null } | PurchaseProblem> {
  const db = await getDb();
  const purchases = purchasesOf(db);
  const orders = db.collection<StoredOrder>(ORDERS);
  const added = draft.lines.filter((line): line is PurchaseDraftLine & { handle: string; variantId: string } => "handle" in line);
  const served = [...new Map(draft.lines.flatMap((line) => line.serve).map(({ orderId }) => [orderId.toHexString(), orderId])).values()];
  if (draft.order && draft.id) return "orderWithOld";

  // Everything the save has to know is asked for side by side: one wait, not four.
  const [existing, products, uses, waiting] = await Promise.all([
    draft.id ? purchases.findOne({ _id: draft.id }) : null,
    added.length > 0
      ? productsOf(db)
          .find({ handle: { $in: [...new Set(added.map((line) => line.handle))] } }, { projection: WITHOUT_GALLERIES })
          .toArray()
      : [],
    draft.id ? lotUses(db) : new Map<string, LotUse>(),
    served.length > 0 ? orders.find({ _id: { $in: served }, status: { $in: OPEN_STATUSES } }, { projection: { items: 1 } }).toArray() : [],
  ]);
  if (draft.id && !existing) return "notFound";

  const id = existing?._id ?? new ObjectId();
  const taken = (lineId: string) => takenOf(uses.get(lotKey(id, lineId)));
  const recorded = new Map((existing?.lines ?? []).map((line) => [line.lineId, line]));
  const kept = new Set<string>();
  const variantOf = (line: { handle: string; variantId: string }) => {
    const product = products.find((doc) => doc.handle === line.handle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    return product && variant ? { product, variant } : null;
  };

  // One line of the purchase for every line of the draft, in the same place: the sale names them by it.
  type Line = Omit<PurchaseLineDoc, "goodsGel" | "sharedGel" | "costGel" | "unitCostGel">;
  const lines: Line[] = [];
  for (const line of draft.lines) {
    if ("lineId" in line) {
      const before = recorded.get(line.lineId);
      if (!before || kept.has(line.lineId)) return "missingProduct";
      if (line.quantity < taken(line.lineId)) return "taken";
      kept.add(line.lineId);
      const { goodsGel, sharedGel, costGel, unitCostGel, ...snapshot } = before;
      void [goodsGel, sharedGel, costGel, unitCostGel];
      lines.push({ ...snapshot, quantity: line.quantity, unitUsd: line.unitUsd });
      continue;
    }
    const found = variantOf(line);
    if (!found) return "missingProduct";
    lines.push({
      lineId: newId(),
      handle: found.product.handle,
      variantId: found.variant.id,
      sku: found.variant.sku,
      title: found.product.title,
      options: { ...found.variant.options },
      image: found.variant.image,
      quantity: line.quantity,
      unitUsd: line.unitUsd,
    });
  }
  // A line that is dropped takes its pieces with it: none of them may be out.
  for (const before of existing?.lines ?? []) {
    if (!kept.has(before.lineId) && taken(before.lineId) > 0) return "taken";
  }

  // VAT left to the rule is worked out from the lines and the other costs; a cost that comes to nothing is none.
  const counted = settledCosts(lines, draft.costs, draft.usdRate).filter((cost) => cost.amount > 0);
  const costed = landedCosts(lines, counted, draft.usdRate);
  const costs: PurchaseCostDoc[] = counted.map(({ auto, ...cost }, index) => ({ id: newId(), ...cost, ...(auto && { auto: true }), amountGel: costed.costs[index] }));
  const now = new Date();
  const fields = {
    purchasedAt: draft.purchasedAt,
    arrivedAt: draft.arrivedAt,
    usdRate: draft.usdRate,
    lines: lines.map((line, index) => ({ ...line, ...costed.lines[index] })),
    costs,
    goodsUsd: costed.goodsUsd,
    goodsGel: costed.goodsGel,
    costsGel: costed.costsGel,
    totalGel: costed.totalGel,
    pieces: costed.pieces,
    note: draft.note,
    updatedAt: now,
  };

  // The sale the purchase was made for: its lines are copied from the catalogue like any sale's, and each
  // holds its pieces of the line of the purchase it names. `sold`: how many pieces of each line are the buyer's.
  const sold = new Map<number, number>();
  const sale: OrderLine[] = [];
  for (const entry of draft.order?.lines ?? []) {
    const source = draft.lines[entry.line];
    const line = lines[entry.line];
    if (!source || !line || !("handle" in source) || sold.has(entry.line) || entry.quantity < 1 || entry.quantity > line.quantity) return "orderLine";
    const found = variantOf(source);
    if (!found) return "missingProduct";
    sold.set(entry.line, entry.quantity);
    sale.push({ ...catalogueLine(found.product, found.variant, entry.gel, entry.quantity), stock: [{ purchaseId: id, lineId: line.lineId, quantity: entry.quantity }] });
  }
  if (draft.order && sale.length === 0) return "orderLine";

  // What the waiting lines take — of what the sale leaves. The orders read above are kept up to date as the
  // takes are handed out, so that a line served by two lines of the purchase is never given more than it lacks.
  const takes: AnyBulkWriteOperation<StoredOrder>[] = [];
  draft.lines.forEach((draftLine, index) => {
    const line = lines[index];
    let free = line.quantity - taken(line.lineId) - (sold.get(index) ?? 0);
    for (const target of draftLine.serve) {
      const order = waiting.find((candidate) => candidate._id.equals(target.orderId));
      const item = order?.items.find((candidate) => candidate.lineId === target.lineId);
      if (!order || !item || item.variantId !== line.variantId) continue;
      const short = item.quantity - (item.stock ?? []).reduce((sum, take) => sum + take.quantity, 0);
      const quantity = Math.min(short, free);
      if (quantity <= 0) continue;
      free -= quantity;
      const take = { purchaseId: id, lineId: line.lineId, quantity };
      item.stock = [...(item.stock ?? []), take];
      takes.push({
        updateOne: {
          // Only while the order is still open: one cancelled a moment ago takes nothing.
          filter: { _id: order._id, status: { $in: OPEN_STATUSES } },
          update: { $push: { "items.$[line].stock": take }, $set: { updatedAt: now } },
          arrayFilters: [{ "line.lineId": target.lineId }],
        },
      });
    }
  });

  const seq = existing?.seq ?? (await nextSeq(db, PURCHASES));
  const number = existing?.number ?? purchaseNumber(seq);
  // The sale gets the next number of the orders' own run, like one written down in the order form.
  let order: { _id: ObjectId; doc: StoredOrder } | null = null;
  if (draft.order) {
    await ensureIndexes(orders);
    order = { _id: new ObjectId(), doc: newOrderDoc(draft.order, sale, await nextSeq(db), now) };
  }

  const write = async (session?: ClientSession) => {
    if (existing) await purchases.updateOne({ _id: id }, { $set: fields }, { session });
    else await purchases.insertOne({ _id: id, number, seq, createdAt: now, ...fields }, { session });
    if (order) await orders.insertOne({ _id: order._id, ...order.doc }, { session });
    if (takes.length > 0) await orders.bulkWrite(takes, { session });
  };
  if (order || takes.length > 0) await db.client.withSession((session) => session.withTransaction(() => write(session)));
  else await write();
  return { id: id.toHexString(), number, order: order ? { id: order._id.toHexString(), number: order.doc.number } : null };
}

/**
 * Says that a purchase has arrived on the given day — its pieces now stand on the shelf — or, with null, that
 * it is still on its way. False where the id names none.
 */
export async function setPurchaseArrived(id: ObjectId, arrivedAt: Date | null): Promise<boolean> {
  const result = await purchasesOf(await getDb()).updateOne({ _id: id }, { $set: { arrivedAt, updatedAt: new Date() } });
  return result.matchedCount > 0;
}

/** Deletes a purchase — for one written down by mistake. Not while any of its pieces is in an order or among the losses. */
export async function removePurchase(id: ObjectId): Promise<true | PurchaseProblem> {
  const db = await getDb();
  const [doc, uses] = await Promise.all([purchasesOf(db).findOne({ _id: id }, { projection: { "lines.lineId": 1 } }), lotUses(db)]);
  if (!doc) return "notFound";
  if (doc.lines.some((line) => takenOf(uses.get(lotKey(id, line.lineId))) > 0)) return "taken";
  await purchasesOf(db).deleteOne({ _id: id });
  return true;
}
