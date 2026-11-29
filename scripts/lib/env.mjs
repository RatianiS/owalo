// What the scripts share: the project's settings and its database.
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { MongoClient } from "mongodb";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** The database the site uses when `MONGODB_DB` is not set — the same name as in `src/lib/mongodb.ts`. */
const DEFAULT_DB = "owala_space";

/**
 * Reads `.env.local` the way `next dev` does. Node's own `--env-file` would do, but it only came with
 * Node 20.6, and the scripts have to run on what is installed.
 */
export function loadEnv() {
  nextEnv.loadEnvConfig(ROOT, true, { info: () => {}, error: console.error });
}

/** Whether `.env.local` names a database to talk to at all. */
export function hasDatabase() {
  return Boolean(process.env.MONGODB_URI?.trim());
}

/** Connects to the shop's database. Close the `client` when done, or the script never ends. */
export async function connect() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is not set — add it to .env.local (see .env.example).");
  const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 15_000 }).connect();
  const name = process.env.MONGODB_DB?.trim() || DEFAULT_DB;
  return { client, db: client.db(name), name };
}
