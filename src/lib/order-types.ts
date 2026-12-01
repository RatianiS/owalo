import type { Locale } from "@/i18n/config";

// The contract between the order form in the browser and POST /api/orders — and what the site's orders
// share with the sales the shop writes down by hand in the admin panel.

/**
 * Where the shop is with an order. One sent from the site starts as "new"; a sale written down in the
 * admin panel is in one of the other four from the start.
 */
export const ORDER_STATUSES = ["new", "in_progress", "delayed", "sold", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Sent from the site's order form, or written down by hand in the admin panel. */
export type OrderSource = "site" | "admin";

/** A cart line as sent to the server: which variant and how many. Prices are never sent — the server looks them up. */
export type OrderItemInput = {
  handle: string;
  sku: string;
  quantity: number;
};

export type CustomerInput = {
  name: string;
  phone: string;
  city: string;
  address: string;
  /** Optional comment for the shop. */
  note: string;
};

export type OrderRequest = {
  items: OrderItemInput[];
  customer: CustomerInput;
  /** The language the visitor ordered in. */
  locale: Locale;
  /** Honeypot: a field people never see or fill. Anything in it marks the request as a bot's. */
  website?: string;
};

export type OrderField = keyof CustomerInput;

/** Why a field was rejected; the form shows the matching text. */
export type FieldError = "required" | "phone" | "tooLong";

export type OrderError =
  /** Some field is missing or malformed — see `fields`. */
  | "invalid"
  /** The order holds no line the server can read. */
  | "empty"
  /** Some items are not in the catalogue or no longer in stock — see `unavailable`. */
  | "unavailable"
  /** Too many orders from this visitor in a short time. */
  | "rateLimited"
  /** The order could not be stored. */
  | "server"
  /** The shop takes no orders on the site for now — see `ORDERS_OPEN`. */
  | "closed";

export type OrderResponse =
  | {
      ok: true;
      /** Human-friendly order number, e.g. "OS-1042". */
      orderNumber: string;
      totalGel: number;
    }
  | {
      ok: false;
      error: OrderError;
      fields?: Partial<Record<OrderField, FieldError>>;
      /** `handle:sku` of every line that can't be ordered any more. */
      unavailable?: string[];
    };

export const ORDER_LIMITS = {
  /** Different variants in one order. */
  maxLines: 30,
  /** Pieces of one variant. */
  maxQuantity: 10,
  name: 80,
  phone: 24,
  city: 60,
  address: 200,
  note: 500,
} as const;

/** The form's fields from top to bottom — the order in which the first mistake is looked for. */
export const ORDER_FIELDS: readonly OrderField[] = ["name", "phone", "city", "address", "note"];

/** The fields that may stay empty. */
export const OPTIONAL_FIELDS: readonly OrderField[] = ["note"];

export type FieldErrors = Partial<Record<OrderField, FieldError>>;

/** 9–15 digits once spaces, dashes, dots, parentheses and one leading "+" are taken out. */
function isPhone(phone: string): boolean {
  return /^\+?\d{9,15}$/.test(phone.replace(/[\s\-.()]/g, ""));
}

/**
 * What is wrong with a customer's details, field by field. The form checks with
 * it before sending and the server after receiving — one set of rules, so the
 * two can never disagree about what a valid order is.
 */
export function customerErrors(customer: CustomerInput): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of ORDER_FIELDS) {
    const value = customer[field].trim();
    if (!value) {
      if (!OPTIONAL_FIELDS.includes(field)) errors[field] = "required";
    } else if (value.length > ORDER_LIMITS[field]) {
      errors[field] = "tooLong";
    } else if (field === "phone" && !isPhone(value)) {
      errors[field] = "phone";
    }
  }
  return errors;
}

/** How carts and orders name a line: product handle plus SKU. */
export function lineKey(handle: string, sku: string): string {
  return `${handle}:${sku}`;
}
