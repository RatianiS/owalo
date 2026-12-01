// Which database a script is about to write to, said in so many words before it does.

/** The live database — the one the site uses when `MONGODB_DB` is not set (scripts/lib/env.mjs). */
export const LIVE_DB = "owala_space";

/** Whether a database is one for trying things out: any but the live one. */
export function isTestDatabase(name) {
  return name !== LIVE_DB;
}

/** One line that names the database, loud about it when it is not the live one. */
export function databaseLine(name) {
  return isTestDatabase(name)
    ? `Database: "${name}" — a TEST database (MONGODB_DB in .env.local). Nothing here reaches the live site.`
    : `Database: "${name}" — the LIVE database.`;
}
