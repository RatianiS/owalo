// Stores the shop's text about one product in MongoDB — the text the site shows for it from then on.
//
//   npm run content:set -- <handle> <file.json>            checks the text and stores it
//   npm run content:set -- <handle> <file.json> --dry-run  only checks it
//   npm run content:set -- <handle> --show                 prints the text the database has for the product
//   npm run content:set -- <handle> --remove               takes the database's text away: the site falls back
//                                                          on src/data/product-content.json, if that has one
//
// The file holds one text in the shape of an entry of src/data/product-content.json: tagline, description
// and features, and — where there is something to say — dimensions (in inches), specs, care, notes and faq,
// each text in Georgian and in English: { "ka": "…", "en": "…" }. The rules a text is written by are in the
// README, under „პროდუქტის ტექსტები“.
//
// The database is the one .env.local names — MONGODB_DB, or "owala_space"; the script says which before it
// writes. A text for a product that waits in the admin panel („Owala-ს სიახლეები“) shows there at once; on the
// site it shows the moment the product is taken into the shop. A text for a product that is on the site
// already shows within ten minutes — at once after „საიტის განახლება“ in the admin panel.
import { readFileSync } from "node:fs";
import { cleanContent, describeProblem, isHandle } from "../src/lib/content-shape.mjs";
import { databaseLine } from "./lib/databases.mjs";
import { connect, loadEnv } from "./lib/env.mjs";

const CONTENT = "content";
const PRODUCTS = "products";

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const [handle, file] = args.filter((arg) => !arg.startsWith("--"));

async function main() {
  if (!isHandle(handle)) throw new Error("Which product? npm run content:set -- <handle> <file.json>");

  let content;
  if (!flags.has("--remove") && !flags.has("--show")) {
    if (!file) throw new Error("Which file holds the text? npm run content:set -- <handle> <file.json>");
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));
    } catch (error) {
      throw new Error(`${file} could not be read as JSON: ${error instanceof Error ? error.message : error}`);
    }
    const checked = cleanContent(parsed);
    if (checked.error) throw new Error(`The text is not stored: ${describeProblem(checked.error)}.`);
    content = checked.content;
    const lists = ["features", "dimensions", "specs", "care", "notes", "faq"].filter((key) => content[key]).map((key) => `${content[key].length} ${key}`);
    console.log(`Text of "${handle}": tagline, description, ${lists.join(", ")} — in Georgian and in English.`);
    if (flags.has("--dry-run")) {
      console.log("Dry run — the text is in order; nothing was written.");
      return;
    }
  }

  loadEnv();
  const { client, db, name } = await connect();
  try {
    console.log(databaseLine(name));
    const texts = db.collection(CONTENT);

    if (flags.has("--show")) {
      const stored = await texts.findOne({ _id: handle }, { projection: { _id: 0, updatedAt: 0, by: 0 } });
      console.log(stored ? JSON.stringify(stored, null, 2) : `The database has no text for "${handle}".`);
      return;
    }
    if (flags.has("--remove")) {
      const removed = await texts.deleteOne({ _id: handle });
      console.log(removed.deletedCount > 0 ? `The database's text for "${handle}" is removed.` : `The database had no text for "${handle}".`);
      return;
    }

    const product = await db.collection(PRODUCTS).findOne({ handle }, { projection: { title: 1, review: 1 } });
    if (!product) throw new Error(`The catalogue has no product "${handle}" — nothing was written. (npm run news:list names the products that wait for a text.)`);

    await texts.replaceOne({ _id: handle }, { ...content, updatedAt: new Date(), by: "script" }, { upsert: true });
    console.log(`Stored the text of "${handle}" (${product.title}).`);
    console.log(
      product.review === "pending"
        ? "The product waits in the admin panel under „Owala-ს სიახლეები“: the text shows there now, and on the site once the product is added to it."
        : "The site shows it within ten minutes — at once after „საიტის განახლება“ in the admin panel.",
    );
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
