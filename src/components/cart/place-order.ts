import type { CustomerInput, OrderRequest, OrderResponse } from "@/lib/order-types";

// What the order form does around its call to POST /api/orders. The rules a customer's details are checked
// by live in lib/order-types.ts, shared with the server.

/** Enough for a server that has to wake up first, yet not an endless wait on a dead connection. */
const TIMEOUT_MS = 30_000;

/** The customer as the shop gets it: without the spaces around what was typed. */
export function trimCustomer(customer: CustomerInput): CustomerInput {
  return {
    name: customer.name.trim(),
    phone: customer.phone.trim(),
    city: customer.city.trim(),
    address: customer.address.trim(),
    note: customer.note.trim(),
  };
}

function isOrderResponse(reply: unknown): reply is OrderResponse {
  if (typeof reply !== "object" || reply === null) return false;
  const { ok, orderNumber, totalGel, error } = reply as Record<string, unknown>;
  if (ok === true) return typeof orderNumber === "string" && typeof totalGel === "number";
  return ok === false && typeof error === "string";
}

/**
 * Sends the order and resolves with the shop's answer — with the "server" error
 * when the reply isn't one, and with "network" when no reply came at all.
 */
export async function placeOrder(order: OrderRequest): Promise<OrderResponse | "network"> {
  let response: Response;
  try {
    response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return "network";
  }

  try {
    const reply: unknown = await response.json();
    if (isOrderResponse(reply)) return reply;
  } catch {
    // Not JSON: an error page of the host rather than an answer of the shop.
  }
  return { ok: false, error: "server" };
}
