import "server-only";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-types";
import { day, money, text } from "./input";
import type { OrderHead } from "./orders";
import type { OrderInput } from "./types";

// What a form sends about a sale beside its lines — the buyer, the money, the days, the status, the note —,
// read as if a stranger had sent it. Two forms send it: the order form, and the purchase form for the sale a
// purchase was made for. Both are read here, so that there is one set of rules for what a sale may say.

/** The most a buyer can be asked for one piece, or for the delivery. */
export const MAX_PRICE = 100_000;

/**
 * The checked and cleaned head of a sale — or, as `error`, what is wrong with it, in words the screen shows.
 * `statuses`: what the sale may be said to be; a form that cannot mean some of them leaves those out.
 */
export function readOrderHead(
  input: Partial<Omit<OrderInput, "id" | "items">> | null | undefined,
  statuses: readonly OrderStatus[] = ORDER_STATUSES,
): { head: OrderHead } | { error: string } {
  const customerName = text(input?.customerName, 80);
  if (!customerName) return { error: "მიუთითე, ვინ იყიდა." };
  const status = statuses.find((known) => known === input?.status);
  if (!status) return { error: "აირჩიე სტატუსი." };

  const orderedAt = day(input?.orderedAt);
  if (!orderedAt) return { error: "მიუთითე შეკვეთის თარიღი." };
  const expectedAt = input?.expectedAt ? day(input.expectedAt) : null;
  if (input?.expectedAt && !expectedAt) return { error: "ჩამოსვლის თარიღი არასწორია." };
  const completedAt = status === "sold" && input?.completedAt ? day(input.completedAt) : null;
  if (status === "sold" && input?.completedAt && !completedAt) return { error: "ჩაბარების თარიღი არასწორია." };

  const paidGel = input?.paidGel === null || input?.paidGel === undefined ? 0 : money(input.paidGel);
  if (paidGel === null) return { error: "გადახდილი თანხა არასწორია." };
  const deliveryGel = input?.deliveryGel === null || input?.deliveryGel === undefined ? 0 : money(input.deliveryGel, MAX_PRICE);
  if (deliveryGel === null) return { error: "მიტანის საფასური არასწორია." };

  return {
    head: {
      customerName,
      customerPhone: text(input?.customerPhone, 24),
      deliveryGel,
      paidGel,
      status,
      orderedAt,
      expectedAt,
      completedAt,
      note: text(input?.note, 1000),
    },
  };
}
