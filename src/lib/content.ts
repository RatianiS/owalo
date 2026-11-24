import type { Locale } from "@/i18n/config";

// What the shop says about a product, in its own words and in both languages:
// the texts of `src/data/product-content.json`. Types and pure helpers only —
// the texts themselves are read on the server, in `src/data/content.ts`.

/** One text in the site's two languages. */
export type Bilingual = Record<Locale, string>;

/** A measurement in inches, as Owala gives it; the site shows centimetres beside it. */
export type Dimension = {
  /** What is measured: a size ("24oz"), a state ("inflated"). */
  label: Bilingual;
  height?: number;
  diameter?: number;
  width?: number;
  depth?: number;
  length?: number;
};

/** The sides a dimension can name, in the order they are shown. */
export const AXES = ["width", "height", "depth", "length", "diameter"] as const;
export type Axis = (typeof AXES)[number];

export type Question = { question: Bilingual; answer: Bilingual };

export type ProductContent = {
  /** One line under the product's name. */
  tagline: Bilingual;
  /** A paragraph: what it is and who it is for. */
  description: Bilingual;
  /** Short facts. */
  features: Bilingual[];
  dimensions?: Dimension[];
  /** Other facts as rows of name and value: capacity, materials, what a pack holds. */
  specs?: { name: Bilingual; value: Bilingual }[];
  /** How to wash and look after it. */
  care?: Bilingual[];
  /** What it fits and does not fit, and the limits of its use. */
  notes?: Bilingual[];
  faq?: Question[];
};

/** A product's texts in one language — what a page is handed. */
export type LocalContent = {
  tagline: string;
  description: string;
  features: string[];
  dimensions: (Omit<Dimension, "label"> & { label: string })[];
  specs: { name: string; value: string }[];
  care: string[];
  notes: string[];
  faq: { question: string; answer: string }[];
};

/** The texts of a product in the page's language; lists a product has nothing for come back empty. */
export function localize(content: ProductContent, locale: Locale): LocalContent {
  const text = (value: Bilingual) => value[locale];
  return {
    tagline: text(content.tagline),
    description: text(content.description),
    features: content.features.map(text),
    dimensions: (content.dimensions ?? []).map(({ label, ...sides }) => ({ ...sides, label: text(label) })),
    specs: (content.specs ?? []).map((row) => ({ name: text(row.name), value: text(row.value) })),
    care: (content.care ?? []).map(text),
    notes: (content.notes ?? []).map(text),
    faq: (content.faq ?? []).map((entry) => ({ question: text(entry.question), answer: text(entry.answer) })),
  };
}

/** Inches as centimetres, to one decimal place: 10.68 → 27.1. */
export function inchesToCm(inches: number): number {
  return Math.round(inches * 25.4) / 10;
}
