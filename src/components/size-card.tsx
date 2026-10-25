"use client";

import { useRef, useState } from "react";
import { Palette } from "lucide-react";
import { findVariant, type SizeOption } from "@/data/catalog";
import { accents, cn } from "@/lib/accents";
import { formatGel } from "@/lib/pricing";
import { BottlePhoto } from "./bottle-photo";
import { ColorDialog } from "./color-dialog";
import { Swatch } from "./swatch";

/** Swatches shown directly on the card; the rest live in the colour picker. */
const INLINE_SWATCHES = 6;

export function SizeCard({ size }: { size: SizeOption }) {
  const [selectedAsin, setSelectedAsin] = useState(size.defaultAsin);
  const [previewAsin, setPreviewAsin] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const accent = accents[size.accent];

  const selected = findVariant(size, selectedAsin);
  const shown = previewAsin ? findVariant(size, previewAsin) : selected;

  // Keep the selected colour visible on the card even when it was picked from the full list.
  const inline = size.variants.slice(0, INLINE_SWATCHES);
  if (!inline.includes(selected)) inline[inline.length - 1] = selected;
  const hiddenCount = size.variants.length - inline.length;

  const openPicker = () => dialogRef.current?.showModal();

  return (
    <article
      id={size.id}
      className="flex scroll-mt-24 flex-col rounded-[1.75rem] bg-white p-2 shadow-sm ring-1 ring-ink/[0.06] transition-shadow duration-300 hover:shadow-[0_24px_48px_-24px_rgb(30_27_38/0.28)]"
    >
      <header className="flex items-center justify-between gap-3 px-3 pt-3">
        <h4 className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-tight">{size.oz}oz</span>
          <span className="text-sm text-ink/50">{size.volume}</span>
        </h4>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", accent.pill)}>
          {size.variants.length} ფერი
        </span>
      </header>

      <button
        type="button"
        onClick={openPicker}
        aria-label={`${size.oz}oz — ფერის არჩევა`}
        className="relative h-72 cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-sky-500 sm:h-80"
      >
        <BottlePhoto
          id={shown.image}
          alt={`${size.model} ${size.oz}oz — ${shown.name}`}
          height={320}
          className="absolute inset-x-0 top-4 mx-auto h-[calc(100%-3rem)] w-auto max-w-full object-contain object-bottom"
        />
        <span
          aria-hidden
          className={cn("absolute bottom-4 left-1/2 h-3 w-24 -translate-x-1/2 rounded-[50%] blur-md", accent.floor)}
        />
      </button>

      <div className="flex flex-1 flex-col px-3 pb-3">
        <p className="text-sm text-ink/50">{size.model}</p>
        <p className="mt-0.5 truncate text-lg font-semibold" title={shown.name}>
          {shown.name}
        </p>

        <div className="mt-3 flex items-center gap-1.5">
          <div
            role="radiogroup"
            aria-label={`${size.oz}oz — ფერები`}
            className="flex min-w-0 flex-wrap gap-1.5"
            onPointerLeave={() => setPreviewAsin(null)}
          >
            {inline.map((variant) => (
              <Swatch
                key={variant.asin}
                variant={variant}
                group={`${size.id}-card`}
                checked={variant.asin === selected.asin}
                onSelect={setSelectedAsin}
                onPreview={setPreviewAsin}
              />
            ))}
          </div>
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={openPicker}
              aria-label={`ყველა ფერის ნახვა (${size.variants.length})`}
              className="h-7 min-w-7 shrink-0 cursor-pointer rounded-full px-2 text-xs font-semibold text-ink/70 ring-1 ring-ink/15 transition-colors hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              +{hiddenCount}
            </button>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink/[0.06] pt-4">
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{formatGel(shown.gel)}</p>
          <button
            type="button"
            onClick={openPicker}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <Palette aria-hidden className="size-4" />
            ფერის არჩევა
          </button>
        </div>
      </div>

      <ColorDialog ref={dialogRef} size={size} selectedAsin={selected.asin} onSelect={setSelectedAsin} />
    </article>
  );
}
