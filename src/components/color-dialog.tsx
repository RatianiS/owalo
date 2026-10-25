"use client";

import { useId, useState, type Ref } from "react";
import { X } from "lucide-react";
import { findVariant, groupByPrice, type SizeOption } from "@/data/catalog";
import { formatGel } from "@/lib/pricing";
import { BottlePhoto } from "./bottle-photo";
import { Swatch } from "./swatch";

type ColorDialogProps = {
  ref: Ref<HTMLDialogElement>;
  size: SizeOption;
  selectedAsin: string;
  onSelect: (asin: string) => void;
};

/** Full colour picker for one size: bottom sheet on phones, centred dialog from `sm` up. */
export function ColorDialog({ ref, size, selectedAsin, onSelect }: ColorDialogProps) {
  const titleId = useId();
  const [previewAsin, setPreviewAsin] = useState<string | null>(null);
  const shown = findVariant(size, previewAsin ?? selectedAsin);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => setPreviewAsin(null)}
      onClick={(event) => {
        // The content fills the dialog, so a click on the dialog itself is a click on the backdrop.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-[1.75rem] bg-white text-ink shadow-2xl backdrop:bg-ink/40 backdrop:backdrop-blur-sm motion-safe:open:animate-sheet-up sm:m-auto sm:h-[min(42rem,88dvh)] sm:max-h-none sm:max-w-3xl sm:rounded-[1.75rem] sm:motion-safe:open:animate-pop-in"
    >
      <div className="flex max-h-[inherit] flex-col sm:grid sm:h-full sm:max-h-none sm:grid-cols-[15rem_minmax(0,1fr)] sm:grid-rows-[auto_minmax(0,1fr)_auto]">
        <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-3 sm:col-start-2 sm:row-start-1 sm:px-6 sm:pt-6">
          <div>
            <h2 id={titleId} className="text-xl font-semibold">
              ფერის არჩევა
            </h2>
            <p className="mt-0.5 text-sm text-ink/55">
              {size.model} · {size.oz}oz ({size.volume})
            </p>
          </div>
          <form method="dialog">
            <button
              aria-label="დახურვა"
              className="grid size-9 place-items-center rounded-full bg-ink/5 text-ink/70 transition-colors hover:bg-ink/10 hover:text-ink focus-visible:outline-2 focus-visible:outline-sky-500"
            >
              <X aria-hidden className="size-5" />
            </button>
          </form>
        </header>

        <div className="flex items-center gap-4 border-y border-ink/[0.06] px-5 py-3 sm:col-start-1 sm:row-span-3 sm:row-start-1 sm:flex-col sm:justify-center sm:gap-6 sm:border-y-0 sm:border-r sm:px-6">
          {/* Narrow bottles keep a fixed slot; wider cups and mugs may take up to 7rem. */}
          <div className="flex h-32 max-w-28 min-w-16 shrink-0 justify-center sm:h-80 sm:w-full sm:max-w-none">
            <BottlePhoto
              id={shown.image}
              alt={`${size.model} ${size.oz}oz — ${shown.name}`}
              height={360}
              className="h-full w-auto max-w-full object-contain object-bottom"
            />
          </div>
          <div className="sm:text-center">
            <p className="leading-snug font-semibold">{shown.name}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{formatGel(shown.gel)}</p>
          </div>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain sm:col-start-2 sm:row-start-2"
          onPointerLeave={() => setPreviewAsin(null)}
        >
          {groupByPrice(size.variants).map((group) => {
            const headingId = `${titleId}-${group.gel}`;
            return (
              <section key={group.gel}>
                <h3
                  id={headingId}
                  className="sticky top-0 z-10 flex items-baseline justify-between bg-white/90 px-5 py-2.5 backdrop-blur sm:px-6"
                >
                  <span className="text-base font-semibold tabular-nums">{formatGel(group.gel)}</span>
                  <span className="text-xs text-ink/50">{group.variants.length} ფერი</span>
                </h3>
                <div
                  role="radiogroup"
                  aria-labelledby={headingId}
                  className="grid grid-cols-4 gap-x-2 gap-y-4 px-5 pt-1 pb-5 min-[420px]:grid-cols-5 sm:px-6"
                >
                  {group.variants.map((variant) => (
                    <Swatch
                      key={variant.asin}
                      variant={variant}
                      group={`${size.id}-dialog`}
                      checked={variant.asin === selectedAsin}
                      onSelect={onSelect}
                      onPreview={setPreviewAsin}
                      labeled
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <footer className="border-t border-ink/[0.06] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:col-start-2 sm:row-start-3 sm:px-6">
          <form method="dialog">
            <button className="w-full rounded-full bg-ink py-3 font-medium text-white transition-colors hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500">
              მზადაა
            </button>
          </form>
        </footer>
      </div>
    </dialog>
  );
}
