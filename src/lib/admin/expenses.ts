import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { lotKey, roundMoney, type ExpenseCategory } from "@/lib/stock";
import { expensesOf, readLots, readStock, type ExpenseDoc, type Lot, type StockTake } from "@/lib/stock-db";
import { dayInGeorgia, optionsLabel } from "./format";
import { freeLots } from "./stock";
import type { AdminExpense } from "./types";

// What the shop spends beside its purchases, as the admin panel writes it down: a day, an amount, what it
// was for, a note. A loss can be a loss of stock — a bottle damaged or gone missing: it then names the
// variant and the pieces, takes them out of their lots as an order would, and is worth what they cost.
//
// Like the other stores of the panel, this one trusts what it is given: the server actions check what a
// browser sent and who is signed in (`src/app/admin/finance/actions.ts`).

/**
 * What an expense comes to. A loss of stock is worth what its pieces cost — read from their lots, so that
 * it follows when the costs of a purchase are filled in later; the amount stored with it stands in where a
 * lot is no longer there to ask.
 */
export function expenseAmount(doc: Pick<ExpenseDoc, "amountGel" | "stock">, lots: Map<string, Lot>): number {
  const takes = doc.stock?.lots ?? [];
  if (takes.length === 0) return doc.amountGel;
  let amount = 0;
  for (const take of takes) {
    const lot = lots.get(lotKey(take.purchaseId, take.lineId));
    if (!lot) return doc.amountGel;
    amount += take.quantity * lot.unitCostGel;
  }
  return roundMoney(amount);
}

function toAdminExpense(doc: WithId<ExpenseDoc>, lots: Map<string, Lot>): AdminExpense {
  return {
    id: doc._id.toHexString(),
    date: dayInGeorgia(doc.date),
    amountGel: expenseAmount(doc, lots),
    category: doc.category,
    note: doc.note,
    stock: doc.stock
      ? {
          variantId: doc.stock.variantId,
          title: doc.stock.title,
          label: optionsLabel(doc.stock.options),
          sku: doc.stock.sku,
          image: doc.stock.image,
          quantity: doc.stock.quantity,
        }
      : null,
  };
}

/** The newest expenses, at most `limit` of them. */
export async function listExpenses(limit = 1000): Promise<AdminExpense[]> {
  const db = await getDb();
  const [docs, lots] = await Promise.all([expensesOf(db).find({}).sort({ date: -1, createdAt: -1 }).limit(limit).toArray(), readLots(db)]);
  return docs.map((doc) => toAdminExpense(doc, lots));
}

/** An expense to be saved, checked and cleaned by the server action. */
export type ExpenseDraft = {
  /** Null: a new expense. */
  id: ObjectId | null;
  /** The day, at midnight UTC. */
  date: Date;
  /** What was spent; for a loss of stock it is worked out here, and what is given is ignored. */
  amountGel: number;
  category: ExpenseCategory;
  note: string;
  /** For a loss of stock: the variant and how many pieces of it. */
  stock: { variantId: string; quantity: number } | null;
};

/** Why an expense could not be saved. */
export type ExpenseProblem =
  /** The expense to change is gone. */
  | "notFound"
  /** The shop has fewer pieces free than are said to be lost. */
  | "notEnough";

/**
 * Saves an expense. A loss of stock takes its pieces out of the variant's lots — what stands on the shelf
 * first, the oldest first; pieces an order has a claim on are not there to lose. The pieces it had taken
 * before are counted as free again first, so that changing a loss never trips over itself.
 * `stockChanged`: the shop's stock is other than it was — the site may have to show another answer.
 */
export async function saveExpense(draft: ExpenseDraft): Promise<{ id: string; stockChanged: boolean } | ExpenseProblem> {
  const db = await getDb();
  const expenses = expensesOf(db);
  const [existing, stock] = await Promise.all([draft.id ? expenses.findOne({ _id: draft.id }) : null, draft.stock ? readStock(db) : null]);
  if (draft.id && !existing) return "notFound";

  let amountGel = draft.amountGel;
  let lost: ExpenseDoc["stock"];
  if (draft.stock && stock) {
    const own = new Map<string, number>();
    for (const take of existing?.stock?.lots ?? []) own.set(lotKey(take.purchaseId, take.lineId), take.quantity);
    const sources = freeLots(stock.lots, stock.uses, draft.stock.variantId, own);

    const takes: StockTake[] = [];
    let need = draft.stock.quantity;
    let cost = 0;
    for (const { lot, free } of sources) {
      if (need === 0) break;
      const quantity = Math.min(free, need);
      takes.push({ purchaseId: new ObjectId(lot.purchaseId), lineId: lot.lineId, quantity });
      cost += quantity * lot.unitCostGel;
      need -= quantity;
    }
    if (need > 0 || sources.length === 0) return "notEnough";

    const { lot } = sources[0];
    amountGel = roundMoney(cost);
    lost = {
      handle: lot.handle,
      variantId: lot.variantId,
      sku: lot.sku,
      title: lot.title,
      options: lot.options,
      image: lot.image,
      quantity: draft.stock.quantity,
      lots: takes,
    };
  }

  const now = new Date();
  const fields = { date: draft.date, amountGel, category: draft.category, note: draft.note, updatedAt: now };
  const stockChanged = Boolean(lost || existing?.stock);
  if (existing) {
    await expenses.updateOne({ _id: existing._id }, lost ? { $set: { ...fields, stock: lost } } : { $set: fields, $unset: { stock: "" } });
    return { id: existing._id.toHexString(), stockChanged };
  }
  const inserted = await expenses.insertOne({ ...fields, ...(lost && { stock: lost }), createdAt: now });
  return { id: inserted.insertedId.toHexString(), stockChanged };
}

/** Deletes an expense; a loss of stock gives its pieces back. Null where the id names none. */
export async function removeExpense(id: ObjectId): Promise<{ stockChanged: boolean } | null> {
  const removed = await expensesOf(await getDb()).findOneAndDelete({ _id: id });
  return removed ? { stockChanged: Boolean(removed.stock) } : null;
}
