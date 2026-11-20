import { ozToMl, parseOz } from "@/lib/volume";
import { format } from "./config";
import type { Messages } from "./messages";

// How Owala's names read on our pages. Option names, plain materials and the
// categories are translated; sizes keep Owala's ounces and gain millilitres;
// colour and model names are never translated.

/** "Size" → "ზომა". Unknown option names are shown as Owala writes them. */
export function optionLabel(name: string, messages: Messages): string {
  return (messages.options as Record<string, string>)[name] ?? name;
}

/** "710 მლ" for a value that names ounces ("24oz", "40oz Tumbler"), otherwise null. */
export function millilitres(value: string, messages: Messages): string | null {
  const oz = parseOz(value);
  return oz === null ? null : `${ozToMl(oz)} ${messages.units.ml}`;
}

/** "Stainless Steel" → "უჟანგავი ფოლადი"; values without a translation stay as they are. */
export function optionValueLabel(value: string, messages: Messages): string {
  return (messages.optionValues as Record<string, string>)[value.toLowerCase()] ?? value;
}

/** A value with its millilitres where it has ounces: "24oz · 710 მლ". */
export function optionValueText(value: string, messages: Messages): string {
  const ml = millilitres(value, messages);
  const label = optionValueLabel(value, messages);
  return ml ? `${label} · ${ml}` : label;
}

/** "38 ფერი" / "1 colour". */
export function colorCount(count: number, messages: Messages): string {
  return format(count === 1 ? messages.colors.one : messages.colors.many, { count });
}

/** "5 მოდელი" / "1 model". */
export function modelCount(count: number, messages: Messages): string {
  return format(count === 1 ? messages.models.one : messages.models.many, { count });
}

/**
 * One line describing a variant's options without its colour, e.g.
 * "24oz · 710 მლ, უჟანგავი ფოლადი" — for cart lines and order summaries.
 */
export function selectionText(selection: Record<string, string>, messages: Messages, skip: string[] = ["Color"]): string {
  return Object.entries(selection)
    .filter(([name]) => !skip.includes(name))
    .map(([, value]) => optionValueText(value, messages))
    .join(", ");
}

/**
 * A collection's name in the page's language: "freesip" → "FreeSip® ოჯახი".
 * One the messages don't know yet keeps the name Owala gave it.
 */
export function categoryName(handle: string, messages: Messages, owalaTitle = handle): string {
  return (messages.categories as Record<string, string>)[handle] ?? owalaTitle;
}

/** The one line that describes a model, where one has been written. */
export function tagline(handle: string, messages: Messages): string | null {
  return (messages.taglines as Record<string, string>)[handle] ?? null;
}
