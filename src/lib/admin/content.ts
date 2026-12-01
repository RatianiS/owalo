import "server-only";
import { productsOf } from "@/lib/catalog-db";
import type { Bilingual, ProductContent } from "@/lib/content";
import { contentOf } from "@/lib/content-db";
import { cleanContent, type ContentProblem } from "@/lib/content-shape.mjs";
import { getDb } from "@/lib/mongodb";
import { readText } from "./products";
import type { ContentInput } from "./types";

// The shop's texts as the admin panel edits them. The panel changes the parts of a text that are plain
// writing — the line under the name, the description, and the lists of features, care and notes, in both
// languages. The tables of a text (its dimensions, its specs) and its questions are written by the script
// (`npm run content:set`); the panel shows them and leaves them as they are.
//
// Whatever is saved here is saved to the database — the text of a product that so far had its text only in
// the file is then the database's, and that is the one the site shows (`src/lib/content-db.ts`).

/** The lists the panel edits: one entry a line, the same lines in both languages. */
const LISTS = ["features", "care", "notes"] as const;
type ListName = (typeof LISTS)[number];

/** Why a text could not be saved. */
export type TextProblem =
  /** The catalogue has no such product. */
  | { kind: "notFound" }
  /** A list has more lines in one language than in the other. */
  | { kind: "lines"; list: ListName }
  /** The text is not of the shape a text has to have. */
  | { kind: "shape"; problem: ContentProblem };

const linesOf = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * Saves what the panel edits of a product's text, into the database. What the panel does not edit — the
 * dimensions, the specs, the questions — is taken over from the text the product has now.
 */
export async function saveText(handle: string, input: ContentInput): Promise<true | TextProblem> {
  const db = await getDb();
  const [exists, current] = await Promise.all([productsOf(db).countDocuments({ handle }, { limit: 1 }), readText(handle)]);
  if (exists === 0) return { kind: "notFound" };

  const lists = {} as Record<ListName, Bilingual[]>;
  for (const list of LISTS) {
    const ka = linesOf(input[list].ka);
    const en = linesOf(input[list].en);
    if (ka.length !== en.length) return { kind: "lines", list };
    lists[list] = ka.map((line, index) => ({ ka: line, en: en[index] }));
  }

  const before: Partial<ProductContent> = current.content ?? {};
  const checked = cleanContent({
    tagline: input.tagline,
    description: input.description,
    features: lists.features,
    dimensions: before.dimensions,
    specs: before.specs,
    care: lists.care,
    notes: lists.notes,
    faq: before.faq,
  });
  if (checked.error) return { kind: "shape", problem: checked.error };

  await contentOf(db).replaceOne({ _id: handle }, { ...checked.content, updatedAt: new Date(), by: "admin" }, { upsert: true });
  return true;
}
