// Puts the catalogue's snapshot — scripts/data/owala-catalog.json, what `npm run sync:catalog` last found at
// owalalife.com — into MongoDB, without asking Owala's site for anything.
//
//   npm run catalog:import               fills an empty database, or brings one up to the snapshot
//   npm run catalog:import -- --dry-run  only says what would change
//
// It is the same merge the sync ends with (scripts/lib/catalog-merge.mjs): prices, discounts and products the
// shop set in the admin panel stay as they are. The database is the one .env.local names — MONGODB_DB, or
// "owala_space".
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describeMerge, mergeCatalog } from "./lib/catalog-merge.mjs";
import { databaseLine } from "./lib/databases.mjs";
import { connect, loadEnv } from "./lib/env.mjs";

const SNAPSHOT = fileURLToPath(new URL("./data/owala-catalog.json", import.meta.url));

loadEnv();
const dryRun = process.argv.includes("--dry-run");
const catalog = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
const { client, db, name } = await connect();
try {
  const variants = catalog.products.reduce((sum, product) => sum + product.variants.length, 0);
  console.log(databaseLine(name));
  console.log(`Snapshot of ${catalog.syncedAt}: ${catalog.products.length} products, ${variants} variants.`);
  const report = await mergeCatalog(db, catalog, { dryRun });
  console.log(describeMerge(report, name).join("\n"));
  if (!dryRun) console.log("The site shows a change to what it sells already within ten minutes — at once after “საიტის განახლება” in the admin panel.");
} finally {
  await client.close();
}
