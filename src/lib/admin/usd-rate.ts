import "server-only";
import type { Collection, Db } from "mongodb";
import { cache } from "react";
import { errorKind, getDb } from "@/lib/mongodb";
import { dayInGeorgia, isDay } from "./format";
import type { UsdRate } from "./types";

// The dollar's official rate: what the National Bank of Georgia sets for every day. The panel shows the rate
// of today, and the purchase form starts with the rate of the day of the purchase.
//
// Nobody types it and nothing runs on a timer. The first page that asks for a day's rate fetches it from the
// bank and writes it into the `usdRates` collection; every later one reads it from there. A day's rate is set
// on the evening before and never changes afterwards, so what is stored is never stale — and the panel goes
// on showing a rate while the bank's site is down.

/** The bank's own address for its rates: one currency, one day. It answers a day off with the rate that was in force. */
const SOURCE = "https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/ka/json/";

/** How long a page waits for the bank before it goes on without a rate. */
const TIMEOUT_MS = 5_000;

/** After the bank could not be reached, it is not asked about the same day again for this long. */
const RETRY_MS = 10 * 60_000;

/** A day's rate as it lies in the `usdRates` collection, under the day itself: "2026-12-01". */
type RateDoc = {
  _id: string;
  /** Lari for one dollar. */
  rate: number;
  /** What it moved by since the rate before; negative: the lari got stronger. */
  change: number | null;
  /** The day the bank set this rate for: an earlier one than `_id` on a weekend or a holiday. */
  setFor: string;
  fetchedAt: Date;
};

function ratesOf(db: Db): Collection<RateDoc> {
  return db.collection<RateDoc>("usdRates");
}

/**
 * What this server instance already knows: a rate — final, and good for as long as the instance lives — or,
 * as null, that the bank did not answer at the time given. On `globalThis`, because a page and a server
 * action get separate copies of a module, and each copy would ask anew.
 */
const shared = globalThis as typeof globalThis & { owalaSpaceUsdRates?: Map<string, { rate: UsdRate | null; at: number }> };
const known = (shared.owalaSpaceUsdRates ??= new Map());

/** Everything the bank's answer has to be before it is believed: a list with one day in it, and the dollar on that day. */
function readAnswer(body: unknown, day: string): Omit<RateDoc, "_id" | "fetchedAt"> | null {
  const entry: unknown = Array.isArray(body) ? body[0] : null;
  const currencies: unknown = typeof entry === "object" && entry !== null ? (entry as { currencies?: unknown }).currencies : null;
  const usd: unknown = Array.isArray(currencies) ? currencies.find((currency: unknown) => (currency as { code?: unknown } | null)?.code === "USD") : null;
  if (typeof usd !== "object" || usd === null) return null;

  const { rate, quantity, diff, validFromDate } = usd as Record<string, unknown>;
  const per = typeof quantity === "number" && quantity > 0 ? quantity : 1;
  const setFor = typeof validFromDate === "string" ? validFromDate.slice(0, 10) : "";
  // A rate for a later day than the one asked about is the bank's answer to a day it knows nothing of yet.
  if (typeof rate !== "number" || !(rate / per > 0.1 && rate / per < 100) || !isDay(setFor) || setFor > day) return null;
  return { rate: Math.round((rate / per) * 10_000) / 10_000, change: typeof diff === "number" && Number.isFinite(diff) ? diff : null, setFor };
}

async function askBank(day: string): Promise<Omit<RateDoc, "_id" | "fetchedAt"> | null> {
  const response = await fetch(`${SOURCE}?currencies=USD&date=${day}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // The answer is kept in the database; a second copy in Next.js's own cache would only be one more thing to go stale.
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error(`The National Bank answered ${response.status}`);
  return readAnswer(await response.json(), day);
}

/**
 * The official rate of a day, "YYYY-MM-DD": from this instance's memory, else from the database, else from
 * the bank — and then written down for everybody after. A day that has not come yet has no rate of its own
 * and gets today's.
 *
 * Null only where no rate can be told at all. When the bank cannot be reached and the day was never asked
 * about, the newest rate the database has from before it stands in, marked `stale`.
 */
export async function usdRateOn(asked: string): Promise<UsdRate | null> {
  if (!isDay(asked)) return null;
  const today = dayInGeorgia();
  const day = asked > today ? today : asked;

  const remembered = known.get(day);
  if (remembered?.rate) return remembered.rate;
  // The bank did not answer a moment ago: it is left alone for a while, and the database alone is asked.
  const bankRests = remembered !== undefined && Date.now() - remembered.at < RETRY_MS;

  try {
    const rates = ratesOf(await getDb());
    const stored = await rates.findOne({ _id: day });
    if (stored) return remember(day, { day, rate: stored.rate, change: stored.change, setFor: stored.setFor, stale: false });

    if (!bankRests) {
      try {
        const answer = await askBank(day);
        if (answer) {
          await rates.updateOne({ _id: day }, { $set: { ...answer, fetchedAt: new Date() } }, { upsert: true });
          return remember(day, { day, ...answer, stale: false });
        }
      } catch (error) {
        console.error(`[usd rate] the National Bank did not answer: ${errorKind(error)}`);
      }
      known.set(day, { rate: null, at: Date.now() });
    }

    // The bank is not to be had: the page gets the last rate anybody wrote down.
    const [last] = await rates.find({ _id: { $lt: day } }).sort({ _id: -1 }).limit(1).toArray();
    return last ? { day, rate: last.rate, change: null, setFor: last.setFor, stale: true } : null;
  } catch (error) {
    // Without the database the panel shows nothing anyway; a rate is not worth failing a page for.
    console.error(`[usd rate] not read: ${errorKind(error)}`);
    return null;
  }
}

function remember(day: string, rate: UsdRate): UsdRate {
  known.set(day, { rate, at: Date.now() });
  return rate;
}

/**
 * The official rate of today, on Georgia's clock. Asked once for a page, however many of its parts show it:
 * on the first visit of a day they would otherwise each go to the bank.
 */
export const usdRateToday = cache((): Promise<UsdRate | null> => usdRateOn(dayInGeorgia()));
