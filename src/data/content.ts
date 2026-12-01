import type { Locale } from "@/i18n/config";
import type { ProductContent, Question } from "@/lib/content";
import data from "./product-content.json";

/**
 * What the shop says about its products, in its own words, as far as it is written into the file the site
 * is built with: `product-content.json`, written from what Owala's pages say (see `scripts/sync-owala.mjs`).
 *
 * The file stands behind the database. A text the database has for a product — the text of every product
 * that came after the file, and of any the admin panel has corrected — is the one the site shows; the file
 * answers for the rest, as it did before texts were kept in the database at all. Pages do not read the file
 * themselves: they ask the catalogue (`getCatalog().getContent` in `src/data/catalog.ts`), which knows both.
 *
 * Import this from server code only.
 */
type ContentFile = {
  /** By product handle. */
  products: Record<string, ProductContent>;
  /** The questions of the "frequently asked" page: about Owala's drinkware in general. */
  help: Question[];
};

const file = data as unknown as ContentFile;

/** What the file says about a product, in both languages — or null where it says nothing. */
export function fileContent(handle: string): ProductContent | null {
  // `Object.hasOwn`: a handle that happens to be "constructor" names no text.
  return Object.hasOwn(file.products, handle) ? file.products[handle] : null;
}

/** The questions of the "frequently asked" page with their answers, in the page's language. */
export function helpQuestions(locale: Locale): { question: string; answer: string }[] {
  return file.help.map((entry) => ({ question: entry.question[locale], answer: entry.answer[locale] }));
}
