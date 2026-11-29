// How Owala's catalogue goes into MongoDB without undoing what the shop decided in the admin panel.
//
// A product document holds Owala's facts and the shop's decisions side by side — the shape is described in
// src/lib/catalog-docs.ts. The merge rewrites the first and never touches the second:
//
//   a product or variant Owala has        → its facts are rewritten; the shop's decisions about it stay
//                                           exactly as the admin panel left them
//   one Owala has and the database lacks  → added, marked `review: "pending"`: it is in the database with
//                                           its photos and its dollar price, and the site does not show it
//                                           until the shop says yes in the admin panel ("Owala-ს სიახლეები")
//   one the shop turned down ("rejected") → its facts are rewritten, the mark stays: it is not offered again
//   one the database has and Owala lacks  → kept and marked `gone`: the site stops showing it
//   one the shop added by hand            → left alone, whatever Owala has
//
// The first fill of an empty database is the one exception to "pending": there is no shop yet for anything
// to be new to, so everything goes in as part of the catalogue.
//
// Nothing is ever deleted here.
import { isDeepStrictEqual } from "node:util";

export const PRODUCTS = "products";
export const CATALOG = "catalog";
export const META_ID = "meta";

/** What Owala says about a product: rewritten by every merge. */
const PRODUCT_FACTS = ["title", "kind", "optionOrder", "options", "linked", "guide"];

/**
 * THE SHOP'S DECISIONS — what the admin panel sets and no merge may change. A field the panel sets on a
 * product or on a variant belongs in one of these two lists; `src/lib/catalog-docs.ts` says what each means.
 *
 * About a variant. A merge builds every variant anew from Owala's facts and then puts these back on top:
 * a decision that is not in this list would be lost at the next sync.
 */
const VARIANT_DECISIONS = ["priceGel", "discountPercent", "hidden", "deleted", "review"];

/**
 * About a product. A merge writes Owala's facts into the product and names no other field, so these stay as
 * they are without being put back; the list is what the merge is checked against (`mergeProduct`) and what
 * the report counts.
 */
const PRODUCT_DECISIONS = ["discountPercent", "hidden", "deleted", "categories", "drinks", "review", "soldOut"];

/** How often a product is read again when the admin panel changed it while the merge was at work. */
const ATTEMPTS = 3;

const noChanges = () => ({ added: 0, gone: 0, back: 0, soldOut: 0, restocked: 0, repriced: 0, repricedUnderHandPrice: 0, retouched: 0 });

/** A variant the database did not have: with `review`, it waits for the shop's word before the site shows it. */
const asNew = (variant, review) => (review ? { ...variant, review: "pending" } : variant);

/** What a variant is beyond its stock and its price: its code, its options, its photos, its tints and marks. */
const VARIANT_LOOKS = ["sku", "options", "image", "gallery", "hex", "button", "buttonText", "pattern", "lastChance"];

/**
 * The variants of a product after the merge: Owala's, in Owala's order, each with the decisions the shop
 * took about it; then what Owala no longer lists, marked as gone, and what the shop added by hand. A variant
 * the product did not have comes in waiting for the shop's word (`review`).
 */
function mergeVariants(current, incoming, review) {
  const before = new Map(current.map((variant) => [variant.id, variant]));
  const seen = new Set();
  const changes = noChanges();
  const added = [];

  const variants = incoming.map((fresh) => {
    seen.add(fresh.id);
    const old = before.get(fresh.id);
    if (!old) {
      changes.added += 1;
      added.push(fresh);
      return asNew(fresh, review);
    }
    // Taken over by the shop (see `detach` in the admin panel): it stays the shop's, even if Owala lists it again.
    if (old.manual) return old;

    if (old.gone) changes.back += 1;
    if (old.available && !fresh.available) changes.soldOut += 1;
    if (!old.available && fresh.available) changes.restocked += 1;
    if (old.usd !== fresh.usd) {
      changes.repriced += 1;
      if (old.priceGel !== undefined) changes.repricedUnderHandPrice += 1;
    }
    if (VARIANT_LOOKS.some((key) => !isDeepStrictEqual(old[key], fresh[key]))) changes.retouched += 1;
    const decisions = Object.fromEntries(
      VARIANT_DECISIONS.filter((key) => old[key] !== undefined).map((key) => [key, old[key]]),
    );
    return { ...fresh, ...decisions };
  });

  for (const old of current) {
    if (seen.has(old.id)) continue;
    if (old.manual) {
      variants.push(old);
    } else {
      if (!old.gone) changes.gone += 1;
      variants.push({ ...old, gone: true });
    }
  }
  return { variants, changes, added };
}

/** What a merge would write to a product the database already has — and whether that is anything at all. */
function mergeProduct(current, incoming, position, review) {
  const { variants, changes, added } = mergeVariants(current.variants ?? [], incoming.variants, review);
  const set = { variants, position };
  const unset = {};
  for (const key of PRODUCT_FACTS) {
    if (incoming[key] !== undefined) set[key] = incoming[key];
    else if (current[key] !== undefined) unset[key] = "";
  }
  if (current.gone) unset.gone = "";

  // The merge's promise, held to its word: none of the shop's decisions about a product is ever written.
  const touched = PRODUCT_DECISIONS.filter((key) => key in set || key in unset);
  if (touched.length > 0) throw new Error(`The merge would change the shop's own ${touched.join(", ")} of "${incoming.handle}" — nothing was written.`);

  const changed = Object.keys(unset).length > 0 || Object.entries(set).some(([key, value]) => !isDeepStrictEqual(current[key], value));
  return { set, unset, changes, added, changed, back: Boolean(current.gone) };
}

/** What the shop has decided so far — the part of the database the merge leaves as it finds it. */
function decisionsIn(docs) {
  const kept = { prices: 0, discounts: 0, hidden: 0, deleted: 0, placed: 0, soldOutRules: 0, pending: 0, rejected: 0, manualProducts: 0, manualVariants: 0 };
  for (const doc of docs) {
    if (doc.source === "manual") {
      kept.manualProducts += 1;
      continue;
    }
    if (doc.discountPercent !== undefined) kept.discounts += 1;
    if (doc.hidden) kept.hidden += 1;
    if (doc.deleted) kept.deleted += 1;
    if (doc.categories !== undefined) kept.placed += 1;
    if (doc.soldOut !== undefined) kept.soldOutRules += 1;
    // A model that waits or was turned down as a whole counts once, not once for each of its variants.
    if (doc.review === "pending") kept.pending += 1;
    if (doc.review === "rejected") kept.rejected += 1;
    for (const variant of doc.variants ?? []) {
      if (variant.manual) {
        kept.manualVariants += 1;
        continue;
      }
      if (variant.priceGel !== undefined) kept.prices += 1;
      if (variant.discountPercent !== undefined) kept.discounts += 1;
      if (variant.hidden) kept.hidden += 1;
      if (variant.deleted) kept.deleted += 1;
      if (!doc.review && variant.review === "pending") kept.pending += 1;
      if (!doc.review && variant.review === "rejected") kept.rejected += 1;
    }
  }
  return kept;
}

/** A variant as the report of what is new names it. */
const briefly = (variant) => ({ id: variant.id, sku: variant.sku, options: variant.options, usd: variant.usd });

/**
 * Merges a catalogue — the object `scripts/sync-owala.mjs` builds, or the snapshot it left in
 * scripts/data/owala-catalog.json — into the database, and returns what it did. With `dryRun` it only says
 * what it would do.
 *
 * `review`: whether what the database does not have yet comes in waiting for the shop's word. Left to itself
 * it is true for every merge but the first fill of an empty database.
 */
export async function mergeCatalog(db, catalog, { dryRun = false, now = new Date(), review } = {}) {
  if (!Array.isArray(catalog?.products) || catalog.products.length === 0) {
    throw new Error("The catalogue to merge has no products — nothing was written.");
  }
  const products = db.collection(PRODUCTS);
  if (!dryRun) await products.createIndexes([{ key: { handle: 1 }, unique: true }]);

  const existing = new Map((await products.find({}).toArray()).map((doc) => [doc.handle, doc]));
  const waits = review ?? existing.size > 0;
  const report = {
    dryRun,
    /** Whether what is new waits for the shop's word. */
    review: waits,
    added: [],
    changed: [],
    unchanged: 0,
    gone: [],
    back: [],
    skipped: [],
    /** What this merge brought that the shop has to decide about: new models, and new variants of models it has. */
    news: [],
    kept: decisionsIn(existing.values()),
  };

  const fresh = [];
  const updates = [];
  catalog.products.forEach((incoming, position) => {
    const current = existing.get(incoming.handle);
    if (!current) {
      fresh.push({
        ...incoming,
        variants: incoming.variants.map((variant) => asNew(variant, waits)),
        ...(waits && { review: "pending" }),
        source: "owala",
        position,
        rev: 0,
        createdAt: now,
        updatedAt: now,
        syncedAt: now,
      });
      report.added.push({ handle: incoming.handle, variants: incoming.variants.length });
      if (waits) report.news.push({ handle: incoming.handle, title: incoming.title, kind: incoming.kind, model: true, variants: incoming.variants.map(briefly) });
    } else if (current.source === "manual") {
      report.skipped.push({ handle: incoming.handle, reason: "the shop has a product of its own under this handle" });
    } else {
      updates.push({ incoming, position, current });
    }
  });

  // One product at a time is written only if nobody changed it since it was read: a price set in the admin
  // panel while the merge was at work is merged with, never written over.
  await Promise.all(
    updates.map(async ({ incoming, position, current }) => {
      for (let attempt = 1; ; attempt++) {
        const { set, unset, changes, added, changed, back } = mergeProduct(current, incoming, position, waits);
        if (!changed) {
          report.unchanged += 1;
          return;
        }
        if (!dryRun) {
          const result = await products.updateOne(
            { handle: incoming.handle, rev: current.rev },
            {
              $set: { ...set, updatedAt: now },
              ...(Object.keys(unset).length > 0 && { $unset: unset }),
              $inc: { rev: 1 },
            },
          );
          if (result.matchedCount === 0) {
            const again = attempt < ATTEMPTS ? await products.findOne({ handle: incoming.handle }) : null;
            if (!again || again.source === "manual") {
              report.skipped.push({ handle: incoming.handle, reason: "it kept changing in the admin panel — run the sync again" });
              return;
            }
            current = again;
            continue;
          }
        }
        report.changed.push({ handle: incoming.handle, changes });
        if (back) report.back.push(incoming.handle);
        // New variants of a model the shop turned down as a whole are no news: the model stays out, they with it.
        if (waits && added.length > 0 && current.review !== "rejected") {
          report.news.push({ handle: incoming.handle, title: incoming.title, kind: incoming.kind, model: current.review === "pending", variants: added.map(briefly) });
        }
        return;
      }
    }),
  );

  // What Owala no longer has is not thrown away: it is marked, and the site stops showing it.
  const listed = new Set(catalog.products.map((product) => product.handle));
  report.gone = [...existing.values()]
    .filter((doc) => doc.source !== "manual" && !listed.has(doc.handle) && !doc.gone)
    .map((doc) => doc.handle);

  if (!dryRun) {
    if (fresh.length > 0) await products.insertMany(fresh, { ordered: false });
    if (report.gone.length > 0) {
      await products.updateMany(
        { handle: { $in: report.gone }, source: "owala" },
        { $set: { gone: true, updatedAt: now }, $inc: { rev: 1 } },
      );
    }
    // "Seen at Owala just now" is no change to a product: it moves neither `rev` nor `updatedAt`.
    await products.updateMany({ handle: { $in: [...listed] }, source: "owala" }, { $set: { syncedAt: now } });
    await db.collection(CATALOG).updateOne(
      { _id: META_ID },
      {
        $set: {
          source: catalog.source,
          syncedAt: catalog.syncedAt,
          imageBase: catalog.imageBase,
          categories: catalog.categories ?? [],
          bestSellers: catalog.bestSellers ?? [],
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  }
  return report;
}

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** A merge's report as lines for the terminal. */
export function describeMerge(report, databaseName) {
  const lines = [];
  const would = report.dryRun ? "would be " : "";
  lines.push(
    `${report.dryRun ? "Dry run — nothing was written. " : ""}MongoDB "${databaseName}": ` +
      `${report.added.length} ${would}added, ${report.changed.length} ${would}updated, ${report.unchanged} unchanged` +
      `${report.gone.length ? `, ${report.gone.length} ${would}marked as gone` : ""}.`,
  );
  const waiting = report.review ? " — waits for the shop's word" : "";
  for (const { handle, variants } of report.added) lines.push(`  + ${handle}: ${plural(variants, "variant")}${waiting}`);
  for (const { handle, changes } of report.changed) {
    const notes = [
      changes.added && `${changes.added} new${waiting}`,
      changes.gone && `${changes.gone} gone from Owala`,
      changes.back && `${changes.back} back at Owala`,
      changes.soldOut && `${changes.soldOut} sold out`,
      changes.restocked && `${changes.restocked} back in stock`,
      changes.repriced &&
        `${changes.repriced} with a new $ price${changes.repricedUnderHandPrice ? ` (${changes.repricedUnderHandPrice} keep the price set by hand)` : ""}`,
      changes.retouched && `${changes.retouched} with new photos, tints or marks`,
    ].filter(Boolean);
    lines.push(`  ~ ${handle}: ${notes.join(", ") || "its name, its option rows or its place in the menu"}`);
  }
  for (const handle of report.back) lines.push(`  ↺ ${handle}: back at Owala — on the site again`);
  for (const handle of report.gone) lines.push(`  − ${handle}: no longer at Owala — kept in the database, off the site`);
  for (const { handle, reason } of report.skipped) lines.push(`  ! ${handle}: left alone — ${reason}`);

  // What the shop has to decide about: in the database, with photos and dollar prices, and not on the site.
  if (report.news.length > 0) {
    const models = report.news.filter((entry) => entry.model);
    const colours = report.news.filter((entry) => !entry.model);
    lines.push(
      `New at Owala — ${report.dryRun ? "would wait" : "waiting"} in the admin panel under “Owala-ს სიახლეები”, not on the site: ` +
        [models.length && plural(models.length, "model"), colours.length && `new variants of ${plural(colours.length, "model")}`].filter(Boolean).join(", ") +
        ".",
    );
    for (const entry of report.news) {
      const prices = [...new Set(entry.variants.map((variant) => variant.usd).filter((usd) => usd !== undefined))].sort((a, b) => a - b);
      lines.push(`  ★ ${entry.handle}${entry.model ? " (new model)" : ""}: ${plural(entry.variants.length, "variant")}${prices.length ? ` · $${prices.join(", $")}` : ""}`);
    }
  }

  const { kept } = report;
  const decisions = [
    kept.prices && plural(kept.prices, "price set by hand", "prices set by hand"),
    kept.discounts && plural(kept.discounts, "discount"),
    kept.hidden && `${kept.hidden} hidden`,
    kept.deleted && `${kept.deleted} deleted`,
    kept.placed && plural(kept.placed, "model placed by the shop", "models placed by the shop"),
    kept.soldOutRules && plural(kept.soldOutRules, "sold-out rule"),
    kept.pending && `${kept.pending} waiting for the shop's word`,
    kept.rejected && `${kept.rejected} turned down`,
    kept.manualProducts && plural(kept.manualProducts, "product added by hand", "products added by hand"),
    kept.manualVariants && plural(kept.manualVariants, "variant added by hand", "variants added by hand"),
  ].filter(Boolean);
  lines.push(
    decisions.length
      ? `Left as the admin panel set them: ${decisions.join(", ")}.`
      : "The admin panel has set nothing yet: no prices, discounts or products of the shop's own.",
  );
  return lines;
}
