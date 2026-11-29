// How Owala's catalogue goes into MongoDB without undoing what the shop decided in the admin panel.
//
// A product document holds Owala's facts and the shop's decisions side by side — the shape is described in
// src/lib/catalog-docs.ts. The merge rewrites the first and never touches the second:
//
//   a product or variant Owala has        → its facts are rewritten; a price in lari, a discount, "hidden"
//                                           and "deleted" stay exactly as the admin panel left them
//   one Owala has and the database lacks  → added
//   one the database has and Owala lacks  → kept and marked `gone`: the site stops showing it
//   one the shop added by hand            → left alone, whatever Owala has
//
// Nothing is ever deleted here.
import { isDeepStrictEqual } from "node:util";

export const PRODUCTS = "products";
export const CATALOG = "catalog";
export const META_ID = "meta";

/** What Owala says about a product: rewritten by every merge. */
const PRODUCT_FACTS = ["title", "kind", "optionOrder", "options", "linked", "guide"];

/** What the shop decided about a variant: kept by every merge. */
const VARIANT_DECISIONS = ["priceGel", "discountPercent", "hidden", "deleted"];

/** How often a product is read again when the admin panel changed it while the merge was at work. */
const ATTEMPTS = 3;

const noChanges = () => ({ added: 0, gone: 0, back: 0, soldOut: 0, restocked: 0, repriced: 0, repricedUnderHandPrice: 0, retouched: 0 });

/** What a variant is beyond its stock and its price: its code, its options, its photos, its tints and marks. */
const VARIANT_LOOKS = ["sku", "options", "image", "gallery", "hex", "button", "buttonText", "pattern", "lastChance"];

/**
 * The variants of a product after the merge: Owala's, in Owala's order, each with the decisions the shop
 * took about it; then what Owala no longer lists, marked as gone, and what the shop added by hand.
 */
function mergeVariants(current, incoming) {
  const before = new Map(current.map((variant) => [variant.id, variant]));
  const seen = new Set();
  const changes = noChanges();

  const variants = incoming.map((fresh) => {
    seen.add(fresh.id);
    const old = before.get(fresh.id);
    if (!old) {
      changes.added += 1;
      return fresh;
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
  return { variants, changes };
}

/** What a merge would write to a product the database already has — and whether that is anything at all. */
function mergeProduct(current, incoming, position) {
  const { variants, changes } = mergeVariants(current.variants ?? [], incoming.variants);
  const set = { variants, position };
  const unset = {};
  for (const key of PRODUCT_FACTS) {
    if (incoming[key] !== undefined) set[key] = incoming[key];
    else if (current[key] !== undefined) unset[key] = "";
  }
  if (current.gone) unset.gone = "";

  const changed = Object.keys(unset).length > 0 || Object.entries(set).some(([key, value]) => !isDeepStrictEqual(current[key], value));
  return { set, unset, changes, changed, back: Boolean(current.gone) };
}

/** What the shop has decided so far — the part of the database the merge leaves as it finds it. */
function decisionsIn(docs) {
  const kept = { prices: 0, discounts: 0, hidden: 0, deleted: 0, manualProducts: 0, manualVariants: 0 };
  for (const doc of docs) {
    if (doc.source === "manual") {
      kept.manualProducts += 1;
      continue;
    }
    if (doc.discountPercent !== undefined) kept.discounts += 1;
    if (doc.hidden) kept.hidden += 1;
    if (doc.deleted) kept.deleted += 1;
    for (const variant of doc.variants ?? []) {
      if (variant.manual) {
        kept.manualVariants += 1;
        continue;
      }
      if (variant.priceGel !== undefined) kept.prices += 1;
      if (variant.discountPercent !== undefined) kept.discounts += 1;
      if (variant.hidden) kept.hidden += 1;
      if (variant.deleted) kept.deleted += 1;
    }
  }
  return kept;
}

/**
 * Merges a catalogue — the object `scripts/sync-owala.mjs` builds, or the snapshot it left in
 * scripts/data/owala-catalog.json — into the database, and returns what it did. With `dryRun` it only says
 * what it would do.
 */
export async function mergeCatalog(db, catalog, { dryRun = false, now = new Date() } = {}) {
  if (!Array.isArray(catalog?.products) || catalog.products.length === 0) {
    throw new Error("The catalogue to merge has no products — nothing was written.");
  }
  const products = db.collection(PRODUCTS);
  if (!dryRun) await products.createIndexes([{ key: { handle: 1 }, unique: true }]);

  const existing = new Map((await products.find({}).toArray()).map((doc) => [doc.handle, doc]));
  const report = {
    dryRun,
    added: [],
    changed: [],
    unchanged: 0,
    gone: [],
    back: [],
    skipped: [],
    kept: decisionsIn(existing.values()),
  };

  const fresh = [];
  const updates = [];
  catalog.products.forEach((incoming, position) => {
    const current = existing.get(incoming.handle);
    if (!current) {
      fresh.push({ ...incoming, source: "owala", position, rev: 0, createdAt: now, updatedAt: now, syncedAt: now });
      report.added.push({ handle: incoming.handle, variants: incoming.variants.length });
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
        const { set, unset, changes, changed, back } = mergeProduct(current, incoming, position);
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
  for (const { handle, variants } of report.added) lines.push(`  + ${handle}: ${plural(variants, "variant")}`);
  for (const { handle, changes } of report.changed) {
    const notes = [
      changes.added && `${changes.added} new`,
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

  const { kept } = report;
  const decisions = [
    kept.prices && plural(kept.prices, "price set by hand", "prices set by hand"),
    kept.discounts && plural(kept.discounts, "discount"),
    kept.hidden && `${kept.hidden} hidden`,
    kept.deleted && `${kept.deleted} deleted`,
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
