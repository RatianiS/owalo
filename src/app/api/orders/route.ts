import { after } from "next/server";
import { findVariant } from "@/data/catalog";
import { defaultLocale, isLocale } from "@/i18n/config";
import { messengerLink, notifyOwner } from "@/lib/messenger";
import { errorKind, isDatabaseDown } from "@/lib/mongodb";
import {
  ORDER_FIELDS,
  ORDER_LIMITS,
  customerErrors,
  lineKey,
  type CustomerInput,
  type FieldErrors,
  type OrderItemInput,
  type OrderResponse,
} from "@/lib/order-types";
import { createOrder, recordNotification, type OrderedVariant, type StoredOrder } from "@/lib/orders";

// POST /api/orders: takes the order that the cart's form sends, stores it and tells the shop's owner.
// Nothing in a request is trusted: any value may be missing or of the wrong type, and the prices are always
// the catalogue's own.

// The MongoDB driver needs Node's own sockets.
export const runtime = "nodejs";
// An order is never answered from a cache.
export const dynamic = "force-dynamic";

/** The fullest order the form can send — thirty lines, every field at its limit — is under 8 KB. */
const MAX_BODY_BYTES = 20 * 1024;

const RATE_MAX_ORDERS = 5;
const RATE_WINDOW_MS = 10 * 60_000;

function answer(body: OrderResponse, status: number): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** A JSON object — not null and not an array. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The request's body as parsed JSON; undefined when it is too large, broken off or no JSON at all. It is read
 * piece by piece, so that an oversized upload is dropped at the limit instead of being held in memory first —
 * whatever its Content-Length header claims.
 */
async function readJson(request: Request): Promise<unknown> {
  if (!request.body || Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return undefined;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return undefined;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return undefined;
  }
}

/**
 * The visitor's address as the proxy in front of the server reports it. It serves the rate limit alone: it is
 * neither stored with the order nor logged.
 */
function clientIp(request: Request): string {
  // An address has 45 characters at most; a longer first entry is somebody's invention and not worth the memory.
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim().slice(0, 64) || "unknown";
}

/**
 * When each client's recent orders were taken, by IP address. A best effort: the map lives in the memory of this
 * one server instance — every other instance keeps a count of its own, and a restart begins at nothing.
 */
const recentOrders = new Map<string, number[]>();

/**
 * Counts one more order for a client and returns the way to take it back — or null when the client has had its
 * `RATE_MAX_ORDERS` orders of the last `RATE_WINDOW_MS`. An order is counted before it is stored, so that a
 * burst of parallel requests can't slip under the limit together; it is taken back when it was not accepted.
 */
function claimOrder(ip: string): (() => void) | null {
  const now = Date.now();
  // Orders that have left the window are forgotten, and with them every client who has none left: the map
  // never holds more than the clients of the last ten minutes.
  for (const [client, times] of recentOrders) {
    const recent = times.filter((time) => now - time < RATE_WINDOW_MS);
    if (recent.length) recentOrders.set(client, recent);
    else recentOrders.delete(client);
  }

  const times = recentOrders.get(ip) ?? [];
  if (times.length >= RATE_MAX_ORDERS) return null;
  recentOrders.set(ip, [...times, now]);

  return () => {
    const counted = recentOrders.get(ip) ?? [];
    const index = counted.indexOf(now);
    if (index < 0) return;
    if (counted.length === 1) recentOrders.delete(ip);
    else recentOrders.set(ip, counted.filter((_, position) => position !== index));
  };
}

/**
 * The customer as the shop gets it — every field a trimmed string — and what is wrong with it, field by field.
 * The rules are the form's own (`customerErrors`, shared with it): the form shows these errors under its
 * fields. Whatever is not a string counts as not filled in.
 */
function readCustomer(input: unknown): { customer: CustomerInput; fields: FieldErrors } {
  const typed = isRecord(input) ? input : {};
  const customer: CustomerInput = { name: "", phone: "", city: "", address: "", note: "" };
  for (const field of ORDER_FIELDS) {
    const raw = typed[field];
    customer[field] = typeof raw === "string" ? raw.trim() : "";
  }
  return { customer, fields: customerErrors(customer) };
}

/**
 * The lines of a cart that can be looked up in the catalogue: a handle, a SKU and a whole number of pieces from
 * 1 to `maxQuantity`. Anything else is not a line and is passed over. A variant listed twice is one line with
 * the pieces added up — to `maxQuantity` at most.
 */
function readItems(input: unknown): OrderItemInput[] {
  const lines = new Map<string, OrderItemInput>();
  for (const item of Array.isArray(input) ? input : []) {
    if (!isRecord(item)) continue;
    const { handle, sku, quantity } = item;
    if (typeof handle !== "string" || typeof sku !== "string" || typeof quantity !== "number") continue;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > ORDER_LIMITS.maxQuantity) continue;
    const key = lineKey(handle, sku);
    const pieces = (lines.get(key)?.quantity ?? 0) + quantity;
    lines.set(key, { handle, sku, quantity: Math.min(pieces, ORDER_LIMITS.maxQuantity) });
  }
  return [...lines.values()];
}

/**
 * Tells the owner on Messenger and notes on the order how that went. By now the order is stored, and it stays
 * so whatever happens here.
 */
async function tellOwner(order: StoredOrder): Promise<void> {
  try {
    await recordNotification(order.number, await notifyOwner(order));
  } catch (error) {
    console.error(`[orders] ${order.number}: outcome of the Messenger push not recorded: ${errorKind(error)}`);
  }
}

/** Checks an order, stores it and answers. Throws when the order could not be stored. */
async function takeOrder(body: Record<string, unknown>): Promise<Response> {
  const { customer, fields } = readCustomer(body.customer);
  if (Object.keys(fields).length) return answer({ ok: false, error: "invalid", fields }, 400);

  const wanted = readItems(body.items);
  if (wanted.length > ORDER_LIMITS.maxLines) return answer({ ok: false, error: "invalid" }, 400);
  if (!wanted.length) return answer({ ok: false, error: "empty" }, 400);

  const lines: OrderedVariant[] = [];
  const unavailable: string[] = [];
  for (const { handle, sku, quantity } of wanted) {
    const found = findVariant(handle, sku);
    if (found?.variant.available) lines.push({ ...found, quantity });
    else unavailable.push(lineKey(handle, sku));
  }
  if (unavailable.length) return answer({ ok: false, error: "unavailable", unavailable }, 409);

  const locale = typeof body.locale === "string" && isLocale(body.locale) ? body.locale : defaultLocale;
  const order = await createOrder({ locale, customer, lines });

  // The owner is told once the visitor has the answer: Meta may take seconds over it, and an order should not.
  try {
    after(() => tellOwner(order));
  } catch {
    // This host can't run anything after an answer has gone out, so the answer waits — a few seconds at most.
    await tellOwner(order);
  }
  return answer(
    { ok: true, orderNumber: order.number, totalGel: order.totalGel, messengerUrl: messengerLink(order, locale) },
    201,
  );
}

export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  if (!isRecord(body)) return answer({ ok: false, error: "invalid" }, 400);
  // The honeypot: people never see this field of the form, so whoever filled it in is a bot. Nothing is stored.
  if (typeof body.website === "string" && body.website !== "") return answer({ ok: false, error: "invalid" }, 400);

  const release = claimOrder(clientIp(request));
  if (!release) return answer({ ok: false, error: "rateLimited" }, 429);

  let response: Response;
  try {
    response = await takeOrder(body);
  } catch (error) {
    // Without a database — not set up, or out of reach — the shop is closed for the moment: 503. Anything else
    // is a fault of this code or of a command. Only the kind of the failure is logged, nothing of the order.
    const down = isDatabaseDown(error);
    console.error(`[orders] ${down ? "database unavailable" : "order not stored"}: ${errorKind(error)}`);
    response = answer({ ok: false, error: "server" }, down ? 503 : 500);
  }
  // Only an accepted order counts against the client's limit.
  if (response.status !== 201) release();
  return response;
}
