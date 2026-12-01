"use server";

import type { Collection, Db } from "mongodb";
import { headers } from "next/headers";
import { adminsOf, createSession, destroySession, getSession, hasSessionSecret, hashPassword, verifyPassword } from "@/lib/admin/auth";
import { asAdmin, text } from "@/lib/admin/input";
import { refreshCatalog } from "@/lib/admin/revalidate";
import type { ActionResult } from "@/lib/admin/types";
import { errorKind, getDb, isDatabaseDown } from "@/lib/mongodb";
import { writeSettings } from "@/lib/settings";
import type { LoginState, PasswordState } from "./form-states";

// Signing in and out, and what the settings page does. Every other action of the panel is beside its page.

/** A failed attempt to sign in. The documents delete themselves an hour on (the index below). */
type LoginAttempt = { ip: string; at: Date };

/** After this many failed attempts within the window, the next ones are turned away unread… */
const MAX_FAILED_PER_ADDRESS = 8;
/** …and after this many from anywhere, everybody's: a guesser who hides behind many addresses is stopped as well. */
const MAX_FAILED_OVERALL = 40;
const WINDOW_MS = 15 * 60_000;

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

const WRONG = "მომხმარებელი ან პაროლი არასწორია.";
const TOO_MANY = "ძალიან ბევრი წარუმატებელი მცდელობა. სცადე 15 წუთში.";
const NO_DATABASE = "ბაზასთან კავშირი ვერ დამყარდა. შეამოწმე MONGODB_URI და ინტერნეტი, შემდეგ სცადე თავიდან.";
const NO_SECRET = "SESSION_SECRET არ არის დაყენებული (მინიმუმ 32 სიმბოლო). დაამატე .env.local-ში ან ჰოსტინგის პარამეტრებში.";

let attemptsIndex: Promise<unknown> | undefined;

function attemptsOf(db: Db): Collection<LoginAttempt> {
  const attempts = db.collection<LoginAttempt>("loginAttempts");
  // Once per process; a failure is not worth failing a sign-in for.
  attemptsIndex ??= attempts.createIndexes([{ key: { at: 1 }, expireAfterSeconds: 3600 }, { key: { ip: 1, at: 1 } }]).catch(() => {
    attemptsIndex = undefined;
  });
  return attempts;
}

/** The visitor's address as the proxy in front of the server reports it; it only serves the count of failed attempts. */
async function clientAddress(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim().slice(0, 64) || "local";
}

async function tooManyAttempts(attempts: Collection<LoginAttempt>, ip: string): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);
  const [fromAddress, overall] = await Promise.all([
    attempts.countDocuments({ ip, at: { $gt: since } }),
    attempts.countDocuments({ at: { $gt: since } }),
  ]);
  return fromAddress >= MAX_FAILED_PER_ADDRESS || overall >= MAX_FAILED_OVERALL;
}

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const username = text(formData.get("username"), 60).toLowerCase();
  const password = formData.get("password");
  if (!username || typeof password !== "string" || !password) return { username, error: "შეიყვანე მომხმარებელი და პაროლი." };
  if (password.length > PASSWORD_MAX) return { username, error: WRONG };
  if (!hasSessionSecret()) return { username, error: NO_SECRET };

  try {
    const db = await getDb();
    const attempts = attemptsOf(db);
    const ip = await clientAddress();
    // The count and the admin are asked for side by side: the database is far, and one wait is enough.
    const [blocked, admin] = await Promise.all([tooManyAttempts(attempts, ip), adminsOf(db).findOne({ username })]);
    if (blocked) return { username, error: TOO_MANY };

    if (!(await verifyPassword(password, admin?.passwordHash)) || !admin) {
      await attempts.insertOne({ ip, at: new Date() });
      return { username, error: WRONG };
    }
    await createSession(admin);
  } catch (error) {
    console.error(`[admin] sign-in failed: ${errorKind(error)}`);
    return { username, error: isDatabaseDown(error) ? NO_DATABASE : "შესვლა ვერ მოხერხდა — სერვერის შეცდომა. სცადე ცოტა ხანში." };
  }
  // The form now loads the page again: with the cookie set, the layout draws the panel instead of the form.
  return { ok: true };
}

/** The button that calls this leaves the panel with a full page load afterwards. */
export async function logout(): Promise<void> {
  await destroySession();
}

export async function changePassword(_previous: PasswordState, formData: FormData): Promise<PasswordState> {
  const session = await getSession();
  if (!session) return { error: "სესია ამოიწურა — შედი თავიდან." };

  const current = formData.get("current");
  const next = formData.get("next");
  const repeat = formData.get("repeat");
  if (typeof current !== "string" || typeof next !== "string" || typeof repeat !== "string") return { error: "შეავსე სამივე ველი." };
  if (next.length < PASSWORD_MIN) return { error: `ახალი პაროლი მინიმუმ ${PASSWORD_MIN} სიმბოლო უნდა იყოს.` };
  if (next.length > PASSWORD_MAX || current.length > PASSWORD_MAX) return { error: "პაროლი ძალიან გრძელია." };
  if (next !== repeat) return { error: "ახალი პაროლები ერთმანეთს არ ემთხვევა." };
  if (next === current) return { error: "ახალი პაროლი ძველისგან უნდა განსხვავდებოდეს." };

  try {
    const db = await getDb();
    const admins = adminsOf(db);
    const attempts = attemptsOf(db);
    const ip = await clientAddress();
    const [blocked, admin] = await Promise.all([tooManyAttempts(attempts, ip), admins.findOne({ username: session.username })]);
    // A session somebody else got hold of must not be a place to guess the password from, either.
    if (blocked) return { error: TOO_MANY };
    if (!admin || !(await verifyPassword(current, admin.passwordHash))) {
      await attempts.insertOne({ ip, at: new Date() });
      return { error: "მიმდინარე პაროლი არასწორია." };
    }

    const passwordHash = await hashPassword(next);
    await admins.updateOne({ _id: admin._id }, { $set: { passwordHash, updatedAt: new Date() }, $unset: { mustChangePassword: "" } });
    // Every session opened under the old password is over; this browser gets one under the new.
    await createSession({ username: admin.username, passwordHash });
  } catch (error) {
    console.error(`[admin] password not changed: ${errorKind(error)}`);
    return { error: isDatabaseDown(error) ? NO_DATABASE : "პაროლი ვერ შეიცვალა — სერვერის შეცდომა. სცადე თავიდან." };
  }
  return { ok: true };
}

/**
 * Makes the site read the catalogue from the database again, now. A change made in the panel does this by
 * itself; the button is for what changed the database from outside — `npm run sync:catalog`, a hand in Atlas.
 */
export async function refreshSite(): Promise<ActionResult> {
  return asAdmin("site refresh", async () => {
    refreshCatalog();
    return { ok: true };
  });
}

/**
 * The shop's switch for what is out of stock — neither at Owala nor on the shop's own shelf: on, it stays on
 * the site, marked as sold out; off, the site does not show it. A model can say otherwise for itself.
 */
export async function setShowSoldOut(show: boolean): Promise<ActionResult> {
  return asAdmin("sold-out switch", async () => {
    if (typeof show !== "boolean") return { ok: false, error: "აირჩიე, ჩანდეს თუ არა." };
    await writeSettings(await getDb(), { showSoldOut: show });
    refreshCatalog();
    return { ok: true };
  });
}
