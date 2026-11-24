import type { Ref } from "react";
import { productPath, type ShopItem } from "@/lib/catalog";
import type { GridModel } from "./filters";
import { ProductCard } from "./product-card";

/** The cards whose photos load at once — a full first row on the widest screens. */
const EAGER = 4;

type CardGridProps = {
  items: ShopItem[];
  /** The models the items belong to: they know what a card has to spell out. */
  models: GridModel[];
  /** What the cards are in the outline of their page. */
  heading: "h2" | "h3";
  ref?: Ref<HTMLUListElement>;
};

/** Owala's product grid: two cards in a row on phones, then three, then four. */
export function CardGrid({ items, models, heading, ref }: CardGridProps) {
  const choices = new Map(models.map((model) => [model.handle, model.choices]));

  return (
    <ul ref={ref} className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
      {items.map((item, index) => (
        // A card is one variant, and its address is what names it. Its code would not do: Owala gives several
        // of its spare straws one code — the same straw, listed once for each bottle it fits.
        <li key={productPath(item.handle, item.options)}>
          <ProductCard
            item={item}
            choices={choices.get(item.handle) ?? []}
            heading={heading}
            eager={index < EAGER}
          />
        </li>
      ))}
    </ul>
  );
}
