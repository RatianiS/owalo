import "server-only";
import type { Collection, Db, ObjectId, WithId } from "mongodb";
import { budgetOf, type LedgerKind } from "@/lib/ledger";
import { getDb } from "@/lib/mongodb";
import { ORDERS, type StoredOrder } from "@/lib/orders";
import { roundMoney } from "@/lib/stock";
import { expensesOf, ownedStock, purchasesOf, readStock } from "@/lib/stock-db";
import { dayInGeorgia } from "./format";
import type { AdminLedgerEntry, BudgetStats } from "./types";

// The shop's ledger, as the admin panel reads and writes it: the salaries it pays, what its owner takes out
// and what the owner puts in (`src/lib/ledger.ts`) — each a day, an amount, a person and a note. With the
// orders, the purchases and the expenses it adds up to the shop's budget: the money it has by its own books.
//
// Like the other stores of the panel, this one trusts what it is given: the server actions check what a
// browser sent and who is signed in (`src/app/admin/finance/actions.ts`).

const LEDGER = "ledger";

/** An entry as it lies in the `ledger` collection. */
export type LedgerDoc = {
  kind: LedgerKind;
  /** The day the money moved, at midnight UTC. */
  date: Date;
  /** In lari, always above nothing: the kind says which way it went. */
  amountGel: number;
  /** Who was paid, who took the money out or put it in. */
  person: string;
  note: string;
  createdAt: Date;
  updatedAt: Date;
};

export function ledgerOf(db: Db): Collection<LedgerDoc> {
  return db.collection<LedgerDoc>(LEDGER);
}

function toEntry(doc: WithId<LedgerDoc>): AdminLedgerEntry {
  return { id: doc._id.toHexString(), kind: doc.kind, date: dayInGeorgia(doc.date), amountGel: doc.amountGel, person: doc.person, note: doc.note };
}

/** The newest entries of the given kinds, at most `limit` of them. */
export async function listLedger(kinds: readonly LedgerKind[], limit = 2000): Promise<AdminLedgerEntry[]> {
  const docs = await ledgerOf(await getDb())
    .find({ kind: { $in: [...kinds] } })
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map(toEntry);
}

/** An entry to be saved, checked and cleaned by the server action. */
export type LedgerDraft = {
  /** Null: a new entry. */
  id: ObjectId | null;
  kind: LedgerKind;
  /** The day, at midnight UTC. */
  date: Date;
  amountGel: number;
  person: string;
  note: string;
};

/** Saves an entry; null where the one to change is gone. An entry keeps its kind: a salary never turns into a withdrawal. */
export async function saveLedgerEntry(draft: LedgerDraft): Promise<{ id: string } | null> {
  const ledger = ledgerOf(await getDb());
  const now = new Date();
  const fields = { date: draft.date, amountGel: draft.amountGel, person: draft.person, note: draft.note, updatedAt: now };
  if (draft.id) {
    const result = await ledger.updateOne({ _id: draft.id, kind: draft.kind }, { $set: fields });
    return result.matchedCount > 0 ? { id: draft.id.toHexString() } : null;
  }
  const inserted = await ledger.insertOne({ kind: draft.kind, ...fields, createdAt: now });
  return { id: inserted.insertedId.toHexString() };
}

/** Deletes an entry; false where the id names none. */
export async function removeLedgerEntry(id: ObjectId): Promise<boolean> {
  const result = await ledgerOf(await getDb()).deleteOne({ _id: id });
  return result.deletedCount > 0;
}

/**
 * The shop's budget as things stand now, whatever stretch of time a page is looking at: every sum that ever
 * moved its money, what that leaves, and — beside the money — what the buyers still owe and what the stock
 * is worth. Five questions asked side by side: one wait.
 */
export async function budgetStats(): Promise<BudgetStats> {
  const db = await getDb();
  const paid = { $ifNull: ["$paidGel", 0] };
  const [moves, [orders], [purchases], [expenses], stock] = await Promise.all([
    ledgerOf(db)
      .aggregate<{ _id: LedgerKind; amount: number }>([{ $group: { _id: "$kind", amount: { $sum: "$amountGel" } } }])
      .toArray(),
    db
      .collection<StoredOrder>(ORDERS)
      .aggregate<{ paid: number; owed: number }>([
        // A cancelled order counts for nothing, as everywhere in the panel: what was paid on it went back.
        { $match: { status: { $ne: "cancelled" } } },
        {
          $group: {
            _id: null,
            paid: { $sum: paid },
            // An order stored before the panel kept accounts owes all of it.
            owed: { $sum: { $ifNull: ["$remainingGel", { $max: [0, { $subtract: ["$totalGel", paid] }] }] } },
          },
        },
      ])
      .toArray(),
    purchasesOf(db)
      .aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: "$totalGel" } } }])
      .toArray(),
    expensesOf(db)
      // A piece written off the stock cost no money on that day: its money left when its purchase was paid.
      .aggregate<{ total: number }>([{ $match: { stock: { $exists: false } } }, { $group: { _id: null, total: { $sum: "$amountGel" } } }])
      .toArray(),
    readStock(db),
  ]);

  const moved = (kind: LedgerKind) => roundMoney(moves.find((row) => row._id === kind)?.amount ?? 0);
  const parts = {
    depositedGel: moved("deposit"),
    receivedGel: roundMoney(orders?.paid ?? 0),
    purchasesGel: roundMoney(purchases?.total ?? 0),
    expensesGel: roundMoney(expenses?.total ?? 0),
    salariesGel: moved("salary"),
    withdrawnGel: moved("withdrawal"),
  };
  return {
    budgetGel: budgetOf(parts),
    ...parts,
    owedGel: roundMoney(orders?.owed ?? 0),
    stockGel: ownedStock(stock.lots.values(), stock.uses).valueGel,
  };
}
