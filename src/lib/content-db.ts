import "server-only";
import type { Collection, Db } from "mongodb";
import type { ProductContent } from "./content";

// The shop's texts about its products, where they lie in MongoDB: one document of the `content` collection
// per product, named by the product's handle, in the very shape of an entry of `src/data/product-content.json`.
//
// The database comes first and the file stands behind it: a product the database has a text for shows that
// text; any other shows what the file says, as it did before texts were kept in the database at all. So the
// text of a new product — written by `npm run content:set` or in the admin panel — shows on the site at
// once, without the site being built again, and the texts in the file stay exactly as they are.

export const CONTENT = "content";

/** Who wrote a text into the database: the script (`npm run content:set`) or the admin panel. */
export type ContentAuthor = "script" | "admin";

export type ContentDoc = ProductContent & { _id: string; updatedAt: Date; by?: ContentAuthor };

export function contentOf(db: Db): Collection<ContentDoc> {
  return db.collection<ContentDoc>(CONTENT);
}

/** A stored text without what is the database's own. */
export function toContent({ _id, updatedAt, by, ...content }: ContentDoc): ProductContent {
  void _id;
  void updatedAt;
  void by;
  return content;
}

/** Every text the database has, by product handle. */
export async function readContent(db: Db): Promise<Record<string, ProductContent>> {
  const docs = await contentOf(db).find({}).toArray();
  return Object.fromEntries(docs.map((doc) => [doc._id, toContent(doc)]));
}
