"use client";

import { useId, type ReactNode } from "react";
import { ArrowUpDown, CupSoda, GlassWater, Ruler, Shapes, type LucideIcon } from "lucide-react";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { optionValueLabel, optionValueText } from "@/i18n/options";
import { DRINKS } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { SORTS, type FilterCategory, type Filters, type GridModel } from "./filters";

/** What a collection can be narrowed down by: only the categories, models and sizes its items have. */
export type Offer = { categories: FilterCategory[]; models: GridModel[]; sizes: string[] };

/** A filter with several options: a segment of the bar on wide screens, a section of the sheet on phones. */
export type FilterGroup = {
  id: string;
  icon: LucideIcon;
  label: string;
  /** What is chosen, by name; nothing while the filter is at rest. */
  chosen: string[];
  /** Its options, as native inputs. */
  control: ReactNode;
};

/**
 * Owala's dropdowns — Sort, Category, Model, Size — described once for both
 * places they show in. Every change reports only what it changes.
 */
export function filterGroups(
  filters: Filters,
  offer: Offer,
  messages: Messages,
  onChange: (change: Partial<Filters>) => void,
): FilterGroup[] {
  const { shop } = messages;
  const sorts = [
    { value: "", label: shop.sortFeatured },
    { value: "price-asc", label: shop.sortPriceUp },
    { value: "price-desc", label: shop.sortPriceDown },
  ];
  const categories = offer.categories.map((category) => ({ value: category.handle, label: category.name }));
  const models = offer.models.map((model) => ({ value: model.handle, label: model.title }));
  const sizes = offer.sizes.map((size) => ({ value: size, label: optionValueText(size, messages) }));

  // A link can name something the collection does not have; it is then shown as the link wrote it.
  const name = (choices: Choice[], value: string) => choices.find((choice) => choice.value === value)?.label ?? value;

  return [
    {
      id: "sort",
      icon: ArrowUpDown,
      label: shop.sort,
      chosen: filters.sort ? [name(sorts, filters.sort)] : [],
      control: (
        <RadioList
          legend={shop.sort}
          choices={sorts}
          value={filters.sort ?? ""}
          onChange={(value) => onChange({ sort: SORTS.find((sort) => sort === value) ?? null })}
        />
      ),
    },
    {
      id: "category",
      icon: Shapes,
      label: shop.category,
      chosen: filters.category ? [name(categories, filters.category)] : [],
      control: (
        <RadioList
          legend={shop.category}
          choices={[{ value: "", label: shop.allCategories }, ...categories]}
          value={filters.category}
          onChange={(category) => onChange({ category })}
        />
      ),
    },
    {
      id: "drinks",
      icon: CupSoda,
      label: shop.drinks,
      chosen: filters.drinks ? [messages.drinks[filters.drinks]] : [],
      control: (
        <RadioList
          legend={shop.drinks}
          choices={[{ value: "", label: shop.allDrinks }, ...DRINKS.map((kind) => ({ value: kind, label: messages.drinks[kind] }))]}
          value={filters.drinks ?? ""}
          onChange={(value) => onChange({ drinks: DRINKS.find((kind) => kind === value) ?? null })}
        />
      ),
    },
    {
      id: "model",
      icon: GlassWater,
      label: shop.model,
      chosen: filters.models.map((handle) => name(models, handle)),
      control: (
        <CheckList
          legend={shop.model}
          choices={models}
          values={filters.models}
          onChange={(handles) => onChange({ models: handles })}
        />
      ),
    },
    {
      id: "size",
      icon: Ruler,
      label: shop.size,
      // In the little room of a segment a size goes without its millilitres.
      chosen: filters.sizes.map((size) => optionValueLabel(size, messages)),
      control: (
        <CheckList
          legend={shop.size}
          choices={sizes}
          values={filters.sizes}
          onChange={(chosen) => onChange({ sizes: chosen })}
          columns
        />
      ),
    },
  ];
}

type Choice = { value: string; label: string };

/** A line of a list of options: tall enough for a finger in the sheet, tighter in the bar's panels. */
const line =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 whitespace-nowrap hover:bg-mist lg:min-h-10 lg:text-sm";

/** A native radio button or checkbox in the shop's ink. */
export const nativeInput =
  "size-4 shrink-0 cursor-pointer accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

type RadioListProps = {
  legend: string;
  choices: Choice[];
  value: string;
  onChange: (value: string) => void;
};

/** One of a few. */
function RadioList({ legend, choices, value, onChange }: RadioListProps) {
  // The list is on the page twice — in the bar and in the sheet — and each needs a group of its own.
  const name = useId();

  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => (
        <label key={choice.value} className={line}>
          <input
            type="radio"
            name={name}
            checked={choice.value === value}
            onChange={() => onChange(choice.value)}
            className={nativeInput}
          />
          {choice.label}
        </label>
      ))}
    </fieldset>
  );
}

type CheckListProps = {
  legend: string;
  choices: Choice[];
  values: string[];
  onChange: (values: string[]) => void;
  /** Short options stand two in a row. */
  columns?: boolean;
};

/** Any of several. */
function CheckList({ legend, choices, values, onChange, columns = false }: CheckListProps) {
  const toggle = (value: string) =>
    onChange(values.includes(value) ? values.filter((other) => other !== value) : [...values, value]);

  return (
    // Each column as wide as its longest option: the panel of the bar grows to fit them.
    <fieldset className={cn(columns && "grid grid-cols-[repeat(2,max-content)] gap-x-2")}>
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => (
        <label key={choice.value} className={line}>
          <input
            type="checkbox"
            checked={values.includes(choice.value)}
            onChange={() => toggle(choice.value)}
            className={nativeInput}
          />
          {choice.label}
        </label>
      ))}
    </fieldset>
  );
}

/** How many options of a filter are chosen, where there is no room to name them. */
export function ChosenCount({ count, className }: { count: number; className?: string }) {
  const { messages } = useI18n();

  return (
    <span
      className={cn(
        "grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-ink px-1.5 text-xs font-bold text-white tabular-nums",
        className,
      )}
    >
      <span aria-hidden>{count}</span>
      <span className="sr-only">{format(messages.shop.selected, { count })}</span>
    </span>
  );
}
