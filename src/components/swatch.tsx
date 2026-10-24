"use client";

import type { PricedVariant } from "@/data/catalog";
import { cn } from "@/lib/accents";
import { photoUrl, swatchUrl } from "@/lib/images";
import { formatGel } from "@/lib/pricing";

type SwatchProps = {
  variant: PricedVariant;
  /** Radio group name — swatches sharing it act as one set of options. */
  group: string;
  checked: boolean;
  onSelect: (asin: string) => void;
  /** Called while a mouse hovers the swatch, to preview the colour. */
  onPreview?: (asin: string) => void;
  /** Bigger swatch with the colour name underneath. */
  labeled?: boolean;
};

export function Swatch({ variant, group, checked, onSelect, onPreview, labeled = false }: SwatchProps) {
  return (
    <label
      className={cn("group cursor-pointer", labeled && "flex flex-col items-center gap-1.5")}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onPreview?.(variant.asin);
      }}
    >
      <input
        type="radio"
        name={group}
        value={variant.asin}
        checked={checked}
        onChange={() => onSelect(variant.asin)}
        className="peer sr-only"
      />
      <span
        className={cn(
          "relative block overflow-hidden rounded-full outline-offset-2 transition-transform duration-200",
          "after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-black/10 after:ring-inset",
          "group-hover:scale-110 peer-checked:outline-2 peer-checked:outline-ink",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-sky-500",
          labeled ? "size-11" : "size-7",
        )}
      >
        {variant.swatch ? (
          <img
            src={swatchUrl(variant.swatch)}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          // No colour chip on Amazon: zoom into the middle of the bottle in the product photo.
          <span
            className="block size-full bg-[length:260%] bg-[position:50%_62%] bg-no-repeat"
            style={{ backgroundImage: `url(${photoUrl(variant.image, 240)})` }}
          />
        )}
      </span>
      {labeled ? (
        <span className="line-clamp-2 text-center text-[11px] leading-tight text-ink/65 peer-checked:font-semibold peer-checked:text-ink">
          {variant.name}
        </span>
      ) : (
        <span className="sr-only">
          {variant.name}, {formatGel(variant.gel)}
        </span>
      )}
    </label>
  );
}
