import "server-only";
import type { Collection, Db } from "mongodb";
import { siteCatalog, type CatalogMeta, type ProductDoc, type SiteCatalog } from "./catalog-docs";
import { readContent } from "./content-db";
import { getDb } from "./mongodb";
import { readSettings } from "./settings";
import { shelfVariants } from "./stock-db";

// Where the catalogue lies in MongoDB. The same names are written by the scripts that fill it
// (`scripts/lib/catalog-merge.mjs`).

/** One document per model, its variants inside. */
export const PRODUCTS = "products";

/** One document: Owala's menu — the categories and the best sellers — as the sync last found it. */
export const CATALOG = "catalog";
export const META_ID = "meta";

export type MetaDoc = CatalogMeta & { _id: typeof META_ID; updatedAt: Date };

export function productsOf(db: Db): Collection<ProductDoc> {
  return db.collection<ProductDoc>(PRODUCTS);
}

export function metaOf(db: Db): Collection<MetaDoc> {
  return db.collection<MetaDoc>(CATALOG);
}

/**
 * The catalogue as the site shows it, straight from the database: the products that are neither hidden nor
 * deleted nor gone from Owala nor still waiting to be taken into the shop, and Owala's menu — with what
 * decides how they are shown: the shop's settings, which variants stand on its own shelf, and the texts the
 * database has. All of it is asked for side by side, so one trip's wait.
 * The site does not call this for every page: `getCatalog` in `src/data/catalog.ts` keeps the answer.
 */
export async function readSiteCatalog(): Promise<SiteCatalog> {
  const db = await getDb();
  const [docs, meta, settings, onShelf, content] = await Promise.all([
    productsOf(db)
      .find({ hidden: { $ne: true }, deleted: { $ne: true }, gone: { $ne: true }, review: { $exists: false } }, { projection: { _id: 0 } })
      .toArray(),
    metaOf(db).findOne({ _id: META_ID }, { projection: { _id: 0, updatedAt: 0 } }),
    readSettings(db),
    shelfVariants(db),
    readContent(db),
  ]);
  return siteCatalog(docs, meta, { showSoldOut: settings.showSoldOut, onShelf }, content);
}
