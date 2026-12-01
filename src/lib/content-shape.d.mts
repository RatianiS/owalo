import type { ProductContent } from "./content";

// The types of content-shape.mjs, which is plain JavaScript so that the scripts can run it as it is.

/** What is wrong with a text, and where: `{ path: "features[2].en", problem: "empty" }`. */
export type ContentProblem = {
  path: string;
  problem: "missing" | "type" | "empty" | "tooLong" | "unknown" | "noSide";
};

/** A product's text, checked and tidied — or the first thing that is wrong with it. */
export function cleanContent(value: unknown): { content: ProductContent; error?: undefined } | { error: ContentProblem; content?: undefined };

/** A problem in words, for the terminal. */
export function describeProblem(problem: ContentProblem): string;

/** A product's handle as the catalogue writes them. */
export function isHandle(value: unknown): value is string;
