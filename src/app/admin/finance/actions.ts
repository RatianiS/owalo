"use server";

import * as store from "@/lib/admin/expenses";
import { asAdmin, day, fail, money, objectId, text, whole } from "@/lib/admin/input";
import { refreshCatalog, refreshPanel } from "@/lib/admin/revalidate";
import type { ActionResult, ExpenseInput } from "@/lib/admin/types";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/stock";

// What the expenses screen does. Each action checks the session (`asAdmin`), reads what the browser sent as
// if a stranger had sent it, and changes the database. An expense never shows on the shop's pages, so only
// the panel's own are drawn again — unless it is a loss of stock: a piece less on the shelf can be a colour
// the site may no longer show as in stock, and the site is then told to look again.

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
