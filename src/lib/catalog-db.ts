import "server-only";
import type { Collection, Db } from "mongodb";
import { siteCatalog, type CatalogMeta, type ProductDoc, type SiteCatalog } from "./catalog-docs";
import { getDb } from "./mongodb";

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
 * The catalogue as the site shows it, straight from the database: the products that are neither hidden
 * nor deleted nor gone from Owala, and Owala's menu — two reads side by side, so one trip's wait.
 * The site does not call this for every page: `getCatalog` in `src/data/catalog.ts` keeps the answer.
 */
export async function readSiteCatalog(): Promise<SiteCatalog> {
  const db = await getDb();
  const [docs, meta] = await Promise.all([
    productsOf(db)
      .find({ hidden: { $ne: true }, deleted: { $ne: true }, gone: { $ne: true } }, { projection: { _id: 0 } })
      .toArray(),
    metaOf(db).findOne({ _id: META_ID }, { projection: { _id: 0, updatedAt: 0 } }),
  ]);
  return siteCatalog(docs, meta);
}
