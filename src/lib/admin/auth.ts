import "server-only";
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Collection, Db } from "mongodb";
import { cookies } from "next/headers";
import { cache } from "react";
import { errorKind, getDb } from "../mongodb";

// Who may use the admin panel, and how the panel knows it is them.
//
// - The password lies in the database as a salted scrypt hash, never as itself and never in the code.
// - Being signed in is a cookie: who, until when, and a signature made with SESSION_SECRET. Nothing is kept
//   on the server, so a page asks the database nothing to know its visitor — except, once a minute, whether
//   the password is still the one the session was opened under. Changing the password ends every other
//   session, within that minute.

/** One who may sign in: a document of the `admins` collection. `scripts/create-admin.mjs` writes it. */
export type AdminDoc = {
  /** Lower case. Unique. */
  username: string;
  /** See `hashPassword`. */
  passwordHash: string;
  /** The password was made up by the script: the panel asks for another one. */
  mustChangePassword?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export function adminsOf(db: Db): Collection<AdminDoc> {
  return db.collection<AdminDoc>("admins");
}

// ── passwords ────────────────────────────────────────────────────────────────────────────────────────────

/**
 * What a guess costs: scrypt with N = 2^15, r = 8, p = 3 — a setting OWASP recommends —, 32 MB of memory and
 * about a quarter of a second for each try. The numbers are written into every hash, so they can be raised
 * later without locking anybody out. `scripts/create-admin.mjs` writes the same format.
 */
const COST = { N: 32_768, r: 8, p: 3 } as const;
const KEY_BYTES = 64;
const SALT_BYTES = 16;

type Cost = { N: number; r: number; p: number };

function derive(password: string, salt: Buffer, { N, r, p }: Cost, bytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // One accent typed in two ways is still one password.
    scrypt(password.normalize("NFKC"), salt, bytes, { N, r, p, maxmem: 256 * N * r }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** "scrypt$N$r$p$salt$key", the last two in base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, COST, KEY_BYTES);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/** A hash nobody's password matches: checked for a name that does not exist, so that it is turned away no faster than a wrong password. */
let nobody: Promise<string> | undefined;

export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [scheme, N, r, p, salt, key] = (stored ?? (await (nobody ??= hashPassword(randomBytes(24).toString("hex"))))).split("$");
  const cost = { N: Number(N), r: Number(r), p: Number(p) };
  // Costs nobody set here are not worked through: a hash asking for a gigabyte is no hash of this shop's.
  const sane = scheme === "scrypt" && cost.N >= 1024 && cost.N <= 2 ** 20 && cost.r >= 1 && cost.r <= 16 && cost.p >= 1 && cost.p <= 16;
  if (!sane || !salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const actual = await derive(password, Buffer.from(salt, "base64url"), cost, expected.length || KEY_BYTES);
  return stored !== undefined && actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** A short fingerprint of a password's hash: it changes when the password does. */
function passwordVersion(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);
}

// ── sessions ─────────────────────────────────────────────────────────────────────────────────────────────

const COOKIE = "owala_admin";
const SESSION_DAYS = 30;

/** How long one server instance goes without asking the database whether a session's password still stands. */
const VERSION_TRUSTED_MS = 60_000;

/** What the cookie carries: who, until when (ms), the password's version, and whether that password is a temporary one. */
type Claims = { u: string; exp: number; pv: string; tmp?: 1 };

export type Session = {
  username: string;
  /** Signed in with a password the script made up: the panel keeps asking for a new one. */
  temporary: boolean;
};

/** The secret the cookie is signed with — or null where the server has none worth the name. */
function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : null;
}

/** Whether signing in can work at all: without a secret no session can be issued or believed. */
export function hasSessionSecret(): boolean {
  return sessionSecret() !== null;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** The claims of a cookie that this server signed and that has not run out — nothing of it is believed before that. */
function readClaims(token: string | undefined): Claims | null {
  const secret = sessionSecret();
  const [payload, signature] = token?.split(".") ?? [];
  if (!secret || !payload || !signature) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof claims !== "object" || claims === null) return null;
    const { u, exp, pv, tmp } = claims as Record<string, unknown>;
    if (typeof u !== "string" || typeof exp !== "number" || typeof pv !== "string" || exp < Date.now()) return null;
    return { u, exp, pv, ...(tmp === 1 && { tmp: 1 }) };
  } catch {
    return null;
  }
}

/**
 * What each admin's password version was when this server instance last asked. Kept on `globalThis` rather
 * than in this module: Next.js builds a server action and a page into separate copies of a module, and each
 * copy would remember on its own. Kept per database: the test one has admins of its own.
 */
const shared = globalThis as typeof globalThis & { owalaSpaceAdminVersions?: Map<string, { version: string | null; at: number }> };
const versions = (shared.owalaSpaceAdminVersions ??= new Map());

const versionKey = (username: string) => `${process.env.MONGODB_DB?.trim() || ""}:${username}`;

/** The version of an admin's password: as remembered, if that was not long ago — or, with `fresh`, as the database has it now. */
async function currentVersion(username: string, fresh = false): Promise<string | null> {
  const key = versionKey(username);
  const known = versions.get(key);
  if (!fresh && known && Date.now() - known.at < VERSION_TRUSTED_MS) return known.version;
  const admin = await adminsOf(await getDb()).findOne({ username }, { projection: { passwordHash: 1 } });
  const version = admin ? passwordVersion(admin.passwordHash) : null;
  versions.set(key, { version, at: Date.now() });
  return version;
}

/**
 * Whether a session's password still stands. What this instance remembers is believed while it agrees with
 * the session. When it does not, the password may have been changed a moment ago — on another instance, or
 * by the script — and the session may be the new one: the database is asked before the session is turned away.
 */
async function passwordStands(claims: Claims): Promise<boolean> {
  return (await currentVersion(claims.u)) === claims.pv || (await currentVersion(claims.u, true)) === claims.pv;
}

/** Signs the admin in: from now on the browser shows the cookie with every request to /admin. */
export async function createSession(admin: Pick<AdminDoc, "username" | "passwordHash" | "mustChangePassword">): Promise<void> {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  const version = passwordVersion(admin.passwordHash);
  versions.set(versionKey(admin.username), { version, at: Date.now() });

  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  const claims: Claims = { u: admin.username, exp: expires, pv: version, ...(admin.mustChangePassword && { tmp: 1 }) };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload, secret)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    // The shop's own pages never see it.
    path: "/admin",
    expires: new Date(expires),
  });
}

export async function destroySession(): Promise<void> {
  (await cookies()).set(COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/admin", maxAge: 0 });
}

/**
 * The signed-in admin, or null. Every admin page and every server action asks this itself, before it reads
 * or changes anything: the layout's own check only decides what is drawn, and it is not run again when the
 * visitor moves from one admin page to the next.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const claims = readClaims((await cookies()).get(COOKIE)?.value);
  if (!claims) return null;
  try {
    // A session opened under a password that has since been changed — or for an admin who is gone — is over.
    if (!(await passwordStands(claims))) return null;
  } catch (error) {
    // Without the database nothing in the panel works anyway; the sign-in form says so when it is tried.
    console.error(`[admin] session not checked: ${errorKind(error)}`);
    return null;
  }
  return { username: claims.u, temporary: claims.tmp === 1 };
});
