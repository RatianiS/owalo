import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import { errorKind, isDatabaseDown } from "../mongodb";
import { roundMoney } from "../stock";
import { getSession } from "./auth";
import type { ActionResult } from "./types";

export { roundMoney };

// For the admin panel's server actions. Whatever a browser sends is untrusted — a server action is an
// address anybody can post to — so every value is read through these before it gets near the database.

const UNAUTHORIZED = { ok: false, error: "სესია ამოიწურა — შედი თავიდან.", unauthorized: true } as const;

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/**
 * Runs the work of a server action for the signed-in admin only, and turns whatever goes wrong into an
 * answer the screen can show. Every action of the panel goes through here: none can forget the check.
 */
export async function asAdmin<Data = undefined>(
  what: string,
  work: () => Promise<ActionResult<Data>>,
): Promise<ActionResult<Data>> {
  if (!(await getSession())) return UNAUTHORIZED;
  try {
    return await work();
  } catch (error) {
    // Only the kind of the failure is logged: a message can quote what was typed.
    console.error(`[admin] ${what} failed: ${errorKind(error)}`);
    return fail(
      isDatabaseDown(error)
        ? "ბაზასთან კავშირი ვერ დამყარდა. შეამოწმე ინტერნეტი და სცადე თავიდან."
        : "ვერ შესრულდა — სერვერის შეცდომა. სცადე თავიდან.",
    );
  }
}

/** A trimmed string of at most `max` characters; "" for anything that is no string. */
export function text(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** A number typed or sent: 12.5, "12.5" and "12,5" alike. NaN for anything else. */
function numberOf(value: unknown): number {
  if (typeof value === "number") return value;
  return typeof value === "string" && value.trim() ? Number(value.trim().replace(",", ".")) : NaN;
}

/** An amount of money: finite, not negative, at most `max`, rounded to tetri. Null for anything else. */
export function money(value: unknown, max = 1_000_000): number | null {
  const amount = numberOf(value);
  return Number.isFinite(amount) && amount >= 0 && amount <= max ? roundMoney(amount) : null;
}

/** A positive number of at most `max`, kept to `decimals` places — an exchange rate, a price in dollars. Null for anything else. */
export function positive(value: unknown, max: number, decimals = 4): number | null {
  const number = numberOf(value);
  const scale = 10 ** decimals;
  return Number.isFinite(number) && number > 0 && number <= max ? Math.round(number * scale) / scale : null;
}

/** A whole number between `min` and `max`. Null for anything else — a fraction is not rounded into one. */
export function whole(value: unknown, min: number, max: number): number | null {
  const number = numberOf(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : null;
}

export function objectId(value: unknown): ObjectId | null {
  return typeof value === "string" && /^[0-9a-f]{24}$/i.test(value) ? new ObjectId(value) : null;
}

/** "YYYY-MM-DD" → that day at midnight UTC; null for anything that is no real day. */
export function day(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? date : null;
}

/** A list of strings, each trimmed and none empty; an empty list for anything that is no array. */
export function strings(value: unknown, maxItems = 50, maxLength = 100): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => text(item, maxLength)).filter(Boolean))].slice(0, maxItems);
}

const GEORGIAN: Record<string, string> = {
  ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o", პ: "p",
  ჟ: "zh", რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q", შ: "sh", ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts",
  ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h",
};

/** A name as part of an address: "Owala ბოთლი 24oz" → "owala-botli-24oz". Empty where nothing usable is left. */
export function slug(value: string): string {
  return [...value.toLowerCase()]
    .map((letter) => GEORGIAN[letter] ?? letter)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/** A colour as "#rrggbb", lower case; "" for anything else. */
export function hexColor(value: unknown): string {
  const hex = text(value, 7).toLowerCase();
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : "";
}

/**
 * The address of a photo: a full one, https only — or a path below Owala's image folder ("files/…",
 * "products/…"), as the sync stores them and as a variant taken over from Owala still has it. Such a path
 * can lead nowhere but into that folder: the site always puts the folder's address in front of it. "" for
 * anything else.
 */
export function imageAddress(value: unknown): string {
  const address = text(value, 600);
  if (/^https:\/\/[^\s"'<>]+$/i.test(address)) return address;
  return /^[A-Za-z0-9_][A-Za-z0-9_./%?=&+~()-]*$/.test(address) && !address.includes("..") ? address : "";
}

export function isDuplicateKey(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}
