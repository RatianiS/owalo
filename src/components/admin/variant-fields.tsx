"use client";

import { useId } from "react";
import type { AdminVariant, VariantInput } from "@/lib/admin/types";
import { COLOR, MATERIAL, SIZE } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { checkbox, focusRing, inputClass } from "./styles";
import { Field, Thumb } from "./ui";

/** A variant as its form holds it: every field as the text that was typed. */
export type VariantDraft = {
  options: Record<string, string>;
  sku: string;
  price: string;
  image: string;
  hex: string;
  available: boolean;
};

export const emptyVariant = (names: string[]): VariantDraft => ({
  options: Object.fromEntries(names.map((name) => [name, ""])),
  sku: "",
  price: "",
  image: "",
  hex: "",
  available: true,
});

export const draftOf = (variant: AdminVariant, names: string[]): VariantDraft => ({
  options: Object.fromEntries(names.map((name) => [name, variant.options[name] ?? ""])),
  sku: variant.sku,
  price: variant.priceGel === null ? "" : String(variant.priceGel),
  image: variant.image,
  hex: variant.hex ?? "",
  available: variant.available,
});

/** What the server is sent: an empty price is none (for the server to judge), anything typed is a number or not one. */
export function toVariantInput(draft: VariantDraft): VariantInput {
  const price = draft.price.trim();
  return {
    options: draft.options,
    sku: draft.sku.trim(),
    priceGel: price ? Number(price.replace(",", ".")) : null,
    image: draft.image.trim(),
    hex: draft.hex,
    available: draft.available,
  };
}

/** Owala's names for the options, in Georgian, with a word on what to write. */
const OPTION_FIELDS: Record<string, { label: string; placeholder: string }> = {
  [SIZE]: { label: "ზომა", placeholder: "მაგ. 24oz" },
  [COLOR]: { label: "ფერი", placeholder: "მაგ. Denim" },
  [MATERIAL]: { label: "მასალა", placeholder: "მაგ. Stainless Steel" },
  Style: { label: "სტილი", placeholder: "" },
};

type VariantFieldsProps = {
  draft: VariantDraft;
  onChange: (draft: VariantDraft) => void;
  /** The option names to ask for, in their order. */
  names: string[];
  /** What each option has been so far in this model: offered while typing. */
  suggestions?: Record<string, string[]>;
  /** Under the price, where an empty one means something: "ცარიელი = Owala-ს ფასი ფორმულით (185 ₾)". */
  priceHint?: string;
};

/** The fields of a variant the shop adds by hand: what it is, its code, its price and its photo. */
export function VariantFields({ draft, onChange, names, suggestions = {}, priceHint }: VariantFieldsProps) {
  const id = useId();
  const set = (change: Partial<VariantDraft>) => onChange({ ...draft, ...change });
  // A full address, or one of Owala's own short ones ("files/…"): the server judges it; here it is only shown.
  const photo = /^(https:\/\/\S+|[A-Za-z0-9_][^\s:]*)$/.test(draft.image.trim()) ? draft.image.trim() : null;

  return (
    <div className="space-y-4">
      {names.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {names.map((name) => {
            const { label, placeholder } = OPTION_FIELDS[name] ?? { label: name, placeholder: "" };
            return (
              <Field key={name} label={label} hint={name === SIZE ? "უნციებში დაწერილს (24oz) საიტი მილილიტრებსაც მიუწერს." : undefined}>
                <input
                  value={draft.options[name] ?? ""}
                  onChange={(event) => set({ options: { ...draft.options, [name]: event.target.value } })}
                  placeholder={placeholder}
                  list={`${id}-${name}`}
                  maxLength={60}
                  className={inputClass}
                />
                <datalist id={`${id}-${name}`}>{(suggestions[name] ?? []).map((value) => <option key={value} value={value} />)}</datalist>
              </Field>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ფასი, ₾" hint={priceHint}>
          <input
            value={draft.price}
            onChange={(event) => set({ price: event.target.value })}
            inputMode="numeric"
            placeholder="მაგ. 185"
            maxLength={7}
            className={inputClass}
          />
        </Field>
        <Field label="კოდი" hint="ამ კოდს მყიდველი გიგზავნის. ცარიელს თავად შევარჩევ.">
          <input
            value={draft.sku}
            onChange={(event) => set({ sku: event.target.value })}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={40}
            className={inputClass}
          />
        </Field>
      </div>

      <div className="flex items-start gap-3">
        <Field label="ფოტოს ბმული" hint="სრული მისამართი, https://-ით. კვადრატული ფოტო თეთრ ან გამჭვირვალე ფონზე ყველაზე კარგად ჩანს." className="min-w-0 flex-1">
          {/* Not `type="url"`: a variant taken over from Owala keeps its photo's short address ("files/…"),
              which a browser would refuse as no address at all. */}
          <input
            value={draft.image}
            onChange={(event) => set({ image: event.target.value })}
            type="text"
            inputMode="url"
            placeholder="https://…"
            autoCorrect="off"
            spellCheck={false}
            maxLength={600}
            className={inputClass}
          />
        </Field>
        <Thumb path={photo} size={72} className="mt-[26px]" />
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-3 text-sm font-bold">
          <label htmlFor={`${id}-hex`}>ფერის ტონი</label>
          <input
            id={`${id}-hex`}
            type="color"
            // The picker has no "none": it shows white until a tint is chosen.
            value={draft.hex || "#ffffff"}
            onChange={(event) => set({ hex: event.target.value })}
            className={cn("h-10 w-14 cursor-pointer rounded-lg border border-line bg-white p-1", focusRing)}
          />
          {draft.hex ? (
            <button type="button" onClick={() => set({ hex: "" })} className={cn("cursor-pointer rounded-sm font-normal underline underline-offset-4", focusRing)}>
              მოხსნა
            </button>
          ) : (
            <span className="font-normal text-slate">არ არის</span>
          )}
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-bold">
          <input type="checkbox" checked={draft.available} onChange={(event) => set({ available: event.target.checked })} className={checkbox} />
          მარაგშია
        </label>
      </div>
    </div>
  );
}
