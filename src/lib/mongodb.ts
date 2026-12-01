import { MongoClient, MongoNetworkError, MongoServerSelectionError, type Db } from "mongodb";

// The shop's one connection to MongoDB. For server code on the Node.js runtime only: the driver needs real sockets.

/** `MONGODB_URI` is not set: the shop has no database to keep its orders in. */
export class MongoUriMissingError extends Error {
  constructor() {
    super("MONGODB_URI is not set");
    this.name = "MongoUriMissingError";
  }
}

/** Connecting failed: a wrong address or password, no network, a closed firewall. The driver's error is the `cause`. */
export class MongoConnectError extends Error {
  constructor(cause: unknown) {
    super("Could not connect to MongoDB", { cause });
    this.name = "MongoConnectError";
  }
}

const DEFAULT_DB = "owala_space";

/**
 * How long the driver looks for a server before it gives up. Its own default, 30 s, is as long as the order form
 * waits for an answer at all; with this the visitor still hears in time that the order did not go through.
 */
const SERVER_SELECTION_TIMEOUT_MS = 8_000;

// Kept on `globalThis` rather than in this module: `next dev` evaluates the module anew after every edit, and
// each copy would open a connection pool of its own.
const shared = globalThis as typeof globalThis & { owalaSpaceMongo?: Promise<MongoClient> };

async function connect(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new MongoUriMissingError();
  try {
    return await new MongoClient(uri, { serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS }).connect();
  } catch (error) {
    throw new MongoConnectError(error);
  }
}

/**
 * The shop's database, over the one client that the whole process shares. Rejects when there is no database to
 * talk to — see `isDatabaseDown`.
 */
export async function getDb(): Promise<Db> {
  const client = await (shared.owalaSpaceMongo ??= connect().catch((error: unknown) => {
    // A failed attempt is not kept: the next request connects anew instead of failing with this one's error.
    shared.owalaSpaceMongo = undefined;
    throw error;
  }));
  return client.db(process.env.MONGODB_DB?.trim() || DEFAULT_DB);
}

/**
 * True when a failure means that there is no database to talk to right now — it isn't set up, or it can't be
 * reached — rather than that a command went wrong.
 */
export function isDatabaseDown(error: unknown): boolean {
  return (
    error instanceof MongoUriMissingError ||
    error instanceof MongoConnectError ||
    error instanceof MongoServerSelectionError ||
    error instanceof MongoNetworkError
  );
}

/**
 * What a log may say about a failure: the class and the code of the error and of what caused it, never a
 * message. Messages quote what has no place in a log — the driver names the servers of the connection string
 * that it could not reach, and a command that is refused can repeat the document: what a customer typed.
 */
export function errorKind(error: unknown): string {
  const kinds: string[] = [];
  // Three links of the chain are enough to see where a failure began.
  for (let link = error; link instanceof Error && kinds.length < 3; link = link.cause) {
    const { code } = link as { code?: unknown };
    const hasCode = typeof code === "number" || (typeof code === "string" && /^\w{1,40}$/.test(code));
    kinds.push(hasCode ? `${link.name} ${code}` : link.name);
  }
  return kinds.join(" <- ") || typeof error;
}
