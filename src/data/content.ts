import type { Locale } from "@/i18n/config";
import { localize, type LocalContent, type ProductContent, type Question } from "@/lib/content";
import data from "./product-content.json";

/**
 * What the shop says about its products, in its own words: `product-content.json`,
 * written from what Owala's pages say (see `scripts/sync-owala.mjs`) and kept by
 * hand. A product the file does not know yet simply has no texts.
 *
 * Import this from server code only; a client component gets the texts of its
 * one product, in the page's language, as props.
 */
type ContentFile = {
  /** By product handle. */
  products: Record<string, ProductContent>;
  /** The questions of the "frequently asked" page: about Owala's drinkware in general. */
  help: Question[];
};

const file = data as unknown as ContentFile;

/** A product's texts in the page's language, or null where none have been written. */
export function getContent(handle: string, locale: Locale): LocalContent | null {
  const content = file.products[handle];
  return content ? localize(content, locale) : null;
}

/** The one line that describes a product, where one has been written. */
export function taglineOf(handle: string, locale: Locale): string | null {
  return file.products[handle]?.tagline[locale] ?? null;
}

/** The questions of the "frequently asked" page with their answers, in the page's language. */
export function helpQuestions(locale: Locale): { question: string; answer: string }[] {
  return file.help.map((entry) => ({ question: entry.question[locale], answer: entry.answer[locale] }));
}
