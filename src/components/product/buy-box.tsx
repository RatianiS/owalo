"use client";

import { useId, useState } from "react";
import { localePath } from "@/i18n/config";
import { millilitres, optionLabel, optionValueLabel } from "@/i18n/options";
import {
  COLOR,
  changeOption,
  colorChoices,
  optionRows,
  productPath,
  sizeIsVolume,
  type Product,
  type Variant,
} from "@/lib/catalog";
import { ORDERS_OPEN } from "@/lib/shop";
import { useI18n } from "../i18n-provider";
import { ColorSwatch } from "./color-swatch";
import { ChoiceLinks, ChoiceRadios, OptionRow } from "./option-row";
import { ProductCode } from "./product-code";
import { Purchase } from "./purchase";

type BuyBoxProps = {
  product: Product;
  /** The variant on show. */
  variant: Variant;
  onSelect: (variant: Variant) => void;
};

/**
 * What a visitor picks on a product page — the same rows with the same choices
 * as on the product's page at owalalife.com — and what to do with the pick: the
 * way into the cart, or, while the shop takes no orders on the site, its code.
 */
export function BuyBox({ product, variant, onSelect }: BuyBoxProps) {
  const { locale, messages } = useI18n();
  const id = useId();
  const [patternsOnly, setPatternsOnly] = useState(false);

  // What comes in no colours — a pack of stickers — has no row of them.
  const colors = product.options.some((option) => option.name === COLOR) ? colorChoices(product, variant) : [];
  const patterns = colors.filter((color) => color.variant.pattern);
  // As at Owala, the filter is only offered where it narrows the colours down.
  const canFilter = patterns.length > 0 && patterns.length < colors.length;
  const colorId = `${id}-color`;

  /** A value as a choice reads it: Owala's own word and, for a size that is a volume, its millilitres underneath. */
  const volumes = sizeIsVolume(product);
  const text = (value: string) => ({
    label: optionValueLabel(value, messages),
    note: volumes ? millilitres(value, messages) : null,
  });

  return (
    <div>
      {optionRows(product).map((option, row) => {
        const rowId = `${id}-option-${row}`;
        return (
          <OptionRow key={option.name} labelId={rowId} label={optionLabel(option.name, messages)}>
            <ChoiceRadios
              name={rowId}
              labelledBy={rowId}
              value={variant.options[option.name]}
              choices={option.values.map((value) => ({ value, ...text(value) }))}
              onChange={(value) => onSelect(changeOption(product, variant, option.name, value))}
            />
          </OptionRow>
        );
      })}

      {product.linked?.map((row, index) => {
        const rowId = `${id}-linked-${index}`;
        return (
          <OptionRow key={row.label} labelId={rowId} label={optionLabel(row.label, messages)}>
            <ChoiceLinks
              labelledBy={rowId}
              choices={row.products.map((sibling) => ({
                ...text(sibling.label),
                // The sibling opens with as much of the current choice as it has.
                href: localePath(locale, productPath(sibling.handle, variant.options)),
                current: sibling.handle === product.handle,
              }))}
            />
          </OptionRow>
        );
      })}

      {colors.length > 0 && (
      <div className="mt-6">
        <p className="mb-3">
          <span className="font-bold">
            <span id={colorId}>{optionLabel(COLOR, messages)}</span> -{" "}
          </span>
          {variant.options[COLOR]}
          {variant.lastChance && <span className="ml-2 text-xs text-slate">{messages.stock.lastChance}</span>}
        </p>
        {canFilter && (
          <div className="mb-3">
            <ChoiceRadios
              pills
              name={`${id}-filter`}
              label={messages.product.filter}
              value={patternsOnly ? "patterns" : "all"}
              choices={[
                { value: "all", label: messages.product.filterAll },
                { value: "patterns", label: messages.product.filterPatterns },
              ]}
              onChange={(value) => setPatternsOnly(value === "patterns")}
            />
          </div>
        )}
        {/* Centred while the rows are as wide as the phone, as at Owala; six to a row in the column from `lg` up. */}
        <div role="radiogroup" aria-labelledby={colorId} className="flex flex-wrap justify-center gap-1.5 lg:justify-start">
          {(canFilter && patternsOnly ? patterns : colors).map((color) => (
            <ColorSwatch
              key={color.name}
              group={colorId}
              name={color.name}
              label={[
                color.name,
                !color.variant.available && messages.stock.soldOut,
                color.variant.lastChance && messages.stock.lastChance,
              ]
                .filter(Boolean)
                .join(", ")}
              image={color.variant.image}
              checked={color.name === variant.options[COLOR]}
              onSelect={() => onSelect(color.variant)}
              soldOut={!color.variant.available}
            />
          ))}
        </div>
      </div>
      )}

      {ORDERS_OPEN ? <Purchase product={product} variant={variant} /> : <ProductCode variant={variant} />}
    </div>
  );
}
