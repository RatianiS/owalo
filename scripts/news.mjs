// Says what is new at Owala and still waits for the shop's word: the models the sync brought that the shop
// does not have yet, and the new colours and sizes of models it has — as they stand in MongoDB now.
//
//   npm run news:list            for a person to read
//   npm run news:list -- --json  for a program: one JSON object
//
// It reads and never writes. What it lists is in the database with its photos and its dollar price and not on
// the site; taking it into the shop — or turning it down — is done in the admin panel, under
// „Owala-ს სიახლეები“, and nowhere else.
//
// For every new model it also says whether the shop has written its text yet (in the database, or in
// src/data/product-content.json) and whether .cache/owala/<handle>.json is there to write it from — that
// file is left by `npm run sync:catalog`. A new colour of a model the shop already has needs no text of its
// own: the model's text is about all its colours.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { databaseLine, isTestDatabase } from "./lib/databases.mjs";
import { connect, loadEnv } from "./lib/env.mjs";

const CONTENT_FILE = fileURLToPath(new URL("../src/data/product-content.json", import.meta.url));
const SOURCE_DIR = fileURLToPath(new URL("../.cache/owala/", import.meta.url));

const json = process.argv.includes("--json");
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

async function main() {
  loadEnv();
  const { client, db, name } = await connect();
  try {
    const [docs, stored] = await Promise.all([
      db
        .collection("products")
        .find(
          { deleted: { $ne: true }, gone: { $ne: true }, review: { $ne: "rejected" }, "variants.review": "pending" },
          { projection: { _id: 0, handle: 1, title: 1, kind: 1, review: 1, position: 1, "variants.id": 1, "variants.sku": 1, "variants.options": 1, "variants.usd": 1, "variants.review": 1, "variants.gone": 1, "variants.deleted": 1 } },
        )
        .sort({ position: 1 })
        .toArray(),
      db.collection("content").distinct("_id"),
    ]);
    const inFile = new Set(Object.keys(existsSync(CONTENT_FILE) ? (JSON.parse(readFileSync(CONTENT_FILE, "utf8")).products ?? {}) : {}));
    const inDatabase = new Set(stored);

    const news = docs
      .map((doc) => {
        const variants = doc.variants.filter((variant) => variant.review === "pending" && !variant.gone && !variant.deleted);
        const model = doc.review === "pending";
        const text = inDatabase.has(doc.handle) ? "database" : inFile.has(doc.handle) ? "file" : null;
        const source = `.cache/owala/${doc.handle}.json`;
        return {
          handle: doc.handle,
          title: doc.title,
          kind: doc.kind,
          /** A model the shop does not have yet — or, false, new variants of one it has. */
          model,
          /** Where the shop's text about it lies; null: none is written. */
          text,
          /** Only a new model without a text needs one written. */
          needsText: model && text === null,
          source: existsSync(`${SOURCE_DIR}${doc.handle}.json`) ? source : null,
          usd: [...new Set(variants.map((variant) => variant.usd).filter((usd) => usd !== undefined))].sort((a, b) => a - b),
          variants: variants.map((variant) => ({ id: variant.id, sku: variant.sku, options: variant.options, usd: variant.usd })),
        };
      })
      .filter((entry) => entry.variants.length > 0);

    if (json) {
      console.log(JSON.stringify({ database: name, test: isTestDatabase(name), news }, null, 2));
      return;
    }

    console.log(databaseLine(name));
    if (news.length === 0) {
      console.log("Nothing waits for the shop's word: the catalogue has nothing new of Owala's.");
      return;
    }
    const models = news.filter((entry) => entry.model);
    const colours = news.filter((entry) => !entry.model);
    console.log(
      `Waiting in the admin panel under „Owala-ს სიახლეები“: ${[models.length && plural(models.length, "new model"), colours.length && `new variants of ${plural(colours.length, "model")}`].filter(Boolean).join(", ")}.`,
    );
    for (const entry of news) {
      console.log(`\n★ ${entry.handle} — ${entry.title}${entry.model ? ` (new model, ${entry.kind})` : ""}: ${plural(entry.variants.length, "variant")} · ${entry.usd.map((usd) => `$${usd}`).join(", ") || "no dollar price"}`);
      const colours = [...new Set(entry.variants.map((variant) => Object.values(variant.options).join(" / ")))];
      console.log(`    ${colours.slice(0, 12).join(" · ")}${colours.length > 12 ? ` · … ${colours.length - 12} more` : ""}`);
      if (!entry.model) console.log("    text: not needed — the model has its text already");
      else if (entry.text) console.log(`    text: written (${entry.text === "database" ? "in the database" : "in src/data/product-content.json"})`);
      else console.log(`    text: NOT WRITTEN YET — ${entry.source ? `to be written from ${entry.source}` : `no ${entry.source ?? `.cache/owala/${entry.handle}.json`} to write it from: run npm run sync:catalog first`}`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
