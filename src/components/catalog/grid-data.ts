import { categories, products } from "@/data/catalog";
import type { Messages } from "@/i18n/messages";
import { categoryName } from "@/i18n/options";
import { SIZE, optionRows } from "@/lib/catalog";
import type { FilterCategory, GridModel } from "./filters";

// Server code only: this reads the whole catalogue. What a page hands on to the
// product grid and its cards is cut down here to what they need of it.

/**
 * Every model with the options it offers a choice of beyond colour and size —
 * a material, a style. Two cards can differ in nothing else, so they name theirs.
 */
export const gridModels: GridModel[] = products.map((product) => ({
  handle: product.handle,
  title: product.title,
  choices: optionRows(product)
    .map((option) => option.name)
    .filter((name) => name !== SIZE),
}));

/** Owala's categories under their names in the page's language. */
export function gridCategories(messages: Messages): FilterCategory[] {
  return categories.map((category) => ({
    handle: category.handle,
    name: categoryName(category.handle, messages, category.title),
    products: category.products,
  }));
}
