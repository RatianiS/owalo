"use server";

import * as store from "@/lib/admin/expenses";
import { asAdmin, day, fail, money, objectId, text, whole } from "@/lib/admin/input";
import * as ledger from "@/lib/admin/ledger";
import { refreshCatalog, refreshPanel } from "@/lib/admin/revalidate";
import type { ActionResult, ExpenseInput, LedgerInput } from "@/lib/admin/types";
import { LEDGER_KINDS, type LedgerKind } from "@/lib/ledger";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/stock";

// What the money's screens do: the expenses, the salaries and the budget. Each action checks the session
// (`asAdmin`), reads what the browser sent as if a stranger had sent it, and changes the database. None of
// it ever shows on the shop's pages, so only the panel's own are drawn again — unless an expense is a loss of
// stock: a piece less on the shelf can be a colour the site may no longer show as in stock, and the site is
// then told to look again.

const NOT_FOUND = "ხარჯი ვერ მოიძებნა — შესაძლოა უკვე წაშლილია. განაახლე გვერდი.";

const isCategory = (value: unknown): value is ExpenseCategory => EXPENSE_CATEGORIES.includes(value as ExpenseCategory);

const problems: Record<store.ExpenseProblem, string> = {
  notFound: NOT_FOUND,
  notEnough: "მარაგში ამდენი თავისუფალი ცალი არ არის. შეკვეთაზე მიბმული ცალის ჩამოსაწერად ჯერ ის შეკვეთიდან მოხსენი.",
};

/** Writes an expense down, or changes one. */
export async function saveExpense(input: ExpenseInput): Promise<ActionResult<{ id: string }>> {
  return asAdmin("save expense", async () => {
    const id = input?.id === undefined ? null : objectId(input.id);
    if (input?.id !== undefined && !id) return fail(NOT_FOUND);

    const date = day(input?.date);
    if (!date) return fail("მიუთითე თარიღი.");
    if (!isCategory(input?.category)) return fail("აირჩიე კატეგორია.");

    // Only a loss can be a loss of stock; its amount is then what the lost pieces cost, and none is asked for.
    let stock: { variantId: string; quantity: number } | null = null;
    if (input.category === "loss" && input.stock) {
      const variantId = text(input.stock.variantId, 40);
      const quantity = whole(input.stock.quantity, 1, 999);
      if (!/^[\w-]{1,40}$/.test(variantId)) return fail("აირჩიე, რომელი პროდუქტი დაიკარგა ან დაზიანდა.");
      if (quantity === null) return fail("რაოდენობა უნდა იყოს მთელი რიცხვი, მინიმუმ 1.");
      stock = { variantId, quantity };
    }
    const amountGel = stock ? 0 : money(input?.amountGel, 10_000_000);
    if (amountGel === null || (!stock && amountGel === 0)) return fail("მიუთითე თანხა ლარში.");

    const saved = await store.saveExpense({ id, date, amountGel, category: input.category, note: text(input?.note, 500), stock });
    if (typeof saved === "string") return fail(problems[saved]);
    if (saved.stockChanged) refreshCatalog();
    else refreshPanel();
    return { ok: true, data: { id: saved.id } };
  });
}

/** Deletes an expense; a loss of stock gives its pieces back. */
export async function deleteExpense(id: string): Promise<ActionResult> {
  return asAdmin("delete expense", async () => {
    const expense = objectId(id);
    const removed = expense ? await store.removeExpense(expense) : null;
    if (!removed) return fail(NOT_FOUND);
    if (removed.stockChanged) refreshCatalog();
    else refreshPanel();
    return { ok: true };
  });
}

// ── the ledger: salaries, and what the owner takes out and puts in ──

const ENTRY_NOT_FOUND = "ჩანაწერი ვერ მოიძებნა — შესაძლოა უკვე წაშლილია. განაახლე გვერდი.";

const isLedgerKind = (value: unknown): value is LedgerKind => LEDGER_KINDS.includes(value as LedgerKind);

/** Writes a salary, a withdrawal or a deposit down, or changes one. */
export async function saveLedgerEntry(input: LedgerInput): Promise<ActionResult<{ id: string }>> {
  return asAdmin("save ledger entry", async () => {
    const id = input?.id === undefined ? null : objectId(input.id);
    if (input?.id !== undefined && !id) return fail(ENTRY_NOT_FOUND);
    if (!isLedgerKind(input?.kind)) return fail("ჩანაწერის სახეობა არასწორია. განაახლე გვერდი.");

    const date = day(input?.date);
    if (!date) return fail("მიუთითე თარიღი.");
    const amountGel = money(input?.amountGel, 10_000_000);
    if (amountGel === null || amountGel === 0) return fail("მიუთითე თანხა ლარში.");
    const person = text(input?.person, 80);
    // A salary is somebody's; who took money out or put it in may go unsaid where the shop has one owner.
    if (input.kind === "salary" && !person) return fail("მიუთითე, ვის გადაუხადე ხელფასი.");

    const saved = await ledger.saveLedgerEntry({ id, kind: input.kind, date, amountGel, person, note: text(input?.note, 500) });
    if (!saved) return fail(ENTRY_NOT_FOUND);
    refreshPanel();
    return { ok: true, data: saved };
  });
}

/** Deletes a salary, a withdrawal or a deposit — for one written down by mistake. */
export async function deleteLedgerEntry(id: string): Promise<ActionResult> {
  return asAdmin("delete ledger entry", async () => {
    const entry = objectId(id);
    if (!entry || !(await ledger.removeLedgerEntry(entry))) return fail(ENTRY_NOT_FOUND);
    refreshPanel();
    return { ok: true };
  });
}
