"use client";

import type { AdminCategory, AdminProduct, ProductInput } from "@/lib/admin/types";
import type { Drinks, ProductKind } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { focusRing, inputClass } from "./styles";
import { Field } from "./ui";

/**
 * What a product of the shop's own can be. The site asks two things of a product — what kind it is, and,
 * of drinkware, whether it takes hot drinks —; here they are one choice, in the words a shop would use.
 */
const TYPES: { id: string; label: string; kind: ProductKind; drinks: Drinks | null }[] = [
  { id: "cold", label: "ბოთლი — ცივი სასმელებისთვის", kind: "drinkware", drinks: "cold" },
  { id: "hotCold", label: "თერმოჭიქა — ცხელი და ცივი სასმელებისთვის", kind: "drinkware", drinks: "hotCold" },
  { id: "bag", label: "ჩანთა", kind: "bag", drinks: null },
  { id: "accessory", label: "აქსესუარი", kind: "accessory", drinks: null },
];

/** A product as its form holds it. */
export type ProductDraft = { title: string; type: string; categories: string[] };

export const emptyProduct: ProductDraft = { title: "", type: TYPES[0].id, categories: [] };

export function productDraftOf(product: Pick<AdminProduct, "title" | "kind" | "drinks" | "categories">): ProductDraft {
  const type = TYPES.find((entry) => entry.kind === product.kind && (entry.drinks === null || entry.drinks === (product.drinks ?? "cold")));
  return { title: product.title, type: (type ?? TYPES[0]).id, categories: product.categories };
}

export function toProductInput(draft: ProductDraft): ProductInput {
  const { kind, drinks } = TYPES.find((entry) => entry.id === draft.type) ?? TYPES[0];
  return { title: draft.title.trim(), kind, drinks, categories: draft.categories };
}

type ProductFieldsProps = {
  draft: ProductDraft;
  onChange: (draft: ProductDraft) => void;
  /** The categories of the shop's menu. */
  categories: AdminCategory[];
};

/** The fields of a product the shop adds by hand: its name, what it is, and where the menu lists it. */
export function ProductFields({ draft, onChange, categories }: ProductFieldsProps) {
  const set = (change: Partial<ProductDraft>) => onChange({ ...draft, ...change });

  return (
    <div className="space-y-4">
      <Field label="სახელი" hint="როგორც საიტზე უნდა ეწეროს. მისგან შედგება გვერდის მისამართიც.">
        <input value={draft.title} onChange={(event) => set({ title: event.target.value })} required maxLength={80} className={inputClass} />
      </Field>

      <Field label="ტიპი">
        <select value={draft.type} onChange={(event) => set({ type: event.target.value })} className={inputClass}>
          {TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {type.label}
            </option>
          ))}
        </select>
      </Field>

      {categories.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-sm font-bold">
            კატეგორია
            <span className="font-normal text-slate">რომელ გვერდებზე ჩანდეს</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => {
              const chosen = draft.categories.includes(category.handle);
              return (
                <button
                  key={category.handle}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() =>
                    set({ categories: chosen ? draft.categories.filter((handle) => handle !== category.handle) : [...draft.categories, category.handle] })
                  }
                  className={cn(
                    "inline-flex min-h-10 cursor-pointer items-center rounded-full px-4 text-sm font-bold transition-colors",
                    chosen ? "bg-ink text-white" : "bg-haze text-ink hover:bg-line",
                    focusRing,
                  )}
                >
                  {category.title}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-sm text-slate">კატეგორიის გარეშე პროდუქტი მხოლოდ „ყველა პროდუქტში“ და ძიებაში გამოჩნდება.</p>
        </fieldset>
      )}
    </div>
  );
}
