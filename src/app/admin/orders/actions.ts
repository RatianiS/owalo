"use server";

import { asAdmin, day, fail, money, objectId, text, whole } from "@/lib/admin/input";
import * as store from "@/lib/admin/orders";
import { refreshCatalog, refreshPanel } from "@/lib/admin/revalidate";
import type { ActionResult, OrderInput } from "@/lib/admin/types";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-types";

// What the orders screens do. Each action checks the session (`asAdmin`), reads what the browser sent as
// if a stranger had sent it, and changes the database. An order never shows on the shop's pages, so only
// the panel's own are drawn again — unless the order took pieces from the shop's stock or let go of some:
// whether a colour is on the shelf is something the site shows, and it is then told to look again.

const NOT_FOUND = "შეკვეთა ვერ მოიძებნა — შესაძლოა უკვე წაშლილია. განაახლე გვერდი.";
const MAX_LINES = 40;
const MAX_PRICE = 100_000;

const isStatus = (value: unknown): value is OrderStatus => ORDER_STATUSES.includes(value as OrderStatus);

const problems: Record<store.OrderProblem, string> = {
  notFound: NOT_FOUND,
  missingProduct: "არჩეული პროდუქტი კატალოგში აღარ არის. განაახლე გვერდი და აირჩიე თავიდან.",
  badStatus: "სტატუსი „ახალი“ მხოლოდ საიტიდან მოსულ შეკვეთას აქვს. აირჩიე სხვა სტატუსი.",
};

/** Ends an action that changed an order: the panel is drawn again — and the site too, where the stock moved. */
function refresh(stockChanged: boolean): void {
  if (stockChanged) refreshCatalog();
  else refreshPanel();
}

/** Writes a sale down, or changes one; hands back its id and its number. */
export async function saveOrder(input: OrderInput): Promise<ActionResult<{ id: string; number: string }>> {
  return asAdmin("save order", async () => {
    const id = input?.id === undefined ? null : objectId(input.id);
    if (input?.id !== undefined && !id) return fail(NOT_FOUND);

    const customerName = text(input?.customerName, 80);
    if (!customerName) return fail("მიუთითე, ვინ იყიდა.");
    if (!isStatus(input?.status)) return fail("აირჩიე სტატუსი.");

    const orderedAt = day(input?.orderedAt);
    if (!orderedAt) return fail("მიუთითე შეკვეთის თარიღი.");
    const expectedAt = input?.expectedAt ? day(input.expectedAt) : null;
    if (input?.expectedAt && !expectedAt) return fail("ჩამოსვლის თარიღი არასწორია.");
    const completedAt = input.status === "sold" && input?.completedAt ? day(input.completedAt) : null;
    if (input.status === "sold" && input?.completedAt && !completedAt) return fail("ჩაბარების თარიღი არასწორია.");

    const paidGel = input?.paidGel === null || input?.paidGel === undefined ? 0 : money(input.paidGel);
    if (paidGel === null) return fail("გადახდილი თანხა არასწორია.");
    const deliveryGel = input?.deliveryGel === null || input?.deliveryGel === undefined ? 0 : money(input.deliveryGel, MAX_PRICE);
    if (deliveryGel === null) return fail("მიტანის საფასური არასწორია.");

    if (!Array.isArray(input?.items) || input.items.length === 0) return fail("აირჩიე მინიმუმ ერთი პროდუქტი.");
    if (input.items.length > MAX_LINES) return fail(`ერთ შეკვეთაში მაქსიმუმ ${MAX_LINES} სტრიქონია.`);

    const lines: store.DraftLine[] = [];
    for (const item of input.items) {
      const quantity = whole(item?.quantity, 1, 999);
      const gel = money(item?.gel, MAX_PRICE);
      if (quantity === null) return fail("რაოდენობა უნდა იყოს მთელი რიცხვი, მინიმუმ 1.");
      if (gel === null) return fail("მიუთითე თითოეული პროდუქტის ფასი.");
      const key = text(item?.key, 200);
      const handle = text(item?.handle, 90);
      const variantId = text(item?.variantId, 40);
      const stock = item?.stock === true;
      if (key) lines.push({ key, quantity, gel, stock });
      else if (handle && variantId) lines.push({ handle, variantId, quantity, gel, stock });
      else return fail(problems.missingProduct);
    }

    const saved = await store.saveOrder({
      id,
      customerName,
      customerPhone: text(input?.customerPhone, 24),
      lines,
      deliveryGel,
      paidGel,
      status: input.status,
      orderedAt,
      expectedAt,
      completedAt,
      note: text(input?.note, 1000),
    });
    if (typeof saved === "string") return fail(problems[saved]);
    refresh(saved.stockChanged);
    return { ok: true, data: { id: saved.id, number: saved.number } };
  });
}

/** Moves an order to another status, straight from the list. A cancelled order lets go of the stock it held. */
export async function moveOrder(id: string, status: OrderStatus): Promise<ActionResult> {
  return asAdmin("move order", async () => {
    const order = objectId(id);
    // "new" is where an order from the site starts; nothing is moved back to it by hand.
    if (!order || !isStatus(status) || status === "new") return fail("აირჩიე სტატუსი.");
    const moved = await store.setOrderStatus(order, status);
    if (!moved) return fail(NOT_FOUND);
    refresh(moved.stockChanged);
    return { ok: true };
  });
}

/** Deletes an order for good — for what was written down by mistake. */
export async function deleteOrder(id: string): Promise<ActionResult> {
  return asAdmin("delete order", async () => {
    const order = objectId(id);
    const removed = order ? await store.removeOrder(order) : null;
    if (!removed) return fail(NOT_FOUND);
    refresh(removed.stockChanged);
    return { ok: true };
  });
}
