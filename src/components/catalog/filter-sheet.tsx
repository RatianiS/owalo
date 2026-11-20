"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { nativeInput, type FilterGroup } from "./filter-groups";
import type { Filters } from "./filters";
import { focusRing, primaryButton, quietButton } from "./styles";

/** A switch of the sheet: a whole line to tap, the box at its end. */
const switchLine = "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 font-bold hover:bg-mist";

type FilterSheetProps = {
  open: boolean;
  onClose: () => void;
  groups: FilterGroup[];
  filters: Filters;
  hasPatterns: boolean;
  /** How many cards pass the filters as they stand. */
  results: number;
  onChange: (change: Partial<Filters>) => void;
  onClear: () => void;
};

/** "Filter and Sort" on a phone: the bar's options as the sections of a sheet that rises from the bottom. */
export function FilterSheet({ open, onClose, groups, filters, hasPatterns, results, onChange, onClear }: FilterSheetProps) {
  const { messages } = useI18n();
  const { shop } = messages;
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    if (open && !sheet.open) sheet.showModal();
    if (!open && sheet.open) sheet.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="filter-sheet-title"
      onClose={onClose}
      onClick={(event) => {
        // The content fills the dialog, so a click on the dialog itself is a click on the backdrop.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white text-ink backdrop:bg-ink/40 motion-safe:open:animate-sheet-up"
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <h2 id="filter-sheet-title" className="text-xl font-bold">
            {shop.filterAndSort}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={shop.close}
            className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-mist", focusRing)}
          >
            <X aria-hidden className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-2 pb-4">
          {groups.map((group) => (
            <section key={group.id} aria-labelledby={`sheet-${group.id}`}>
              <h3 id={`sheet-${group.id}`} className="px-3 pb-1 text-sm text-slate">
                {group.label}
              </h3>
              {group.control}
            </section>
          ))}
          <div className="border-t border-line pt-3">
            {hasPatterns && (
              <label className={switchLine}>
                {shop.patterns}
                <input
                  type="checkbox"
                  checked={filters.patterns}
                  onChange={(event) => onChange({ patterns: event.target.checked })}
                  className={nativeInput}
                />
              </label>
            )}
            <label className={switchLine}>
              {shop.hideSoldOut}
              <input
                type="checkbox"
                checked={filters.inStock}
                onChange={(event) => onChange({ inStock: event.target.checked })}
                className={nativeInput}
              />
            </label>
          </div>
        </div>

        <footer className="flex gap-3 border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClear} className={cn(quietButton, "cursor-pointer px-5 text-sm")}>
            {shop.clear}
          </button>
          {/* Says how many cards wait behind the sheet — short enough for half a phone's width. */}
          <button type="button" onClick={onClose} className={cn(primaryButton, "min-w-0 flex-1 cursor-pointer px-4 text-sm")}>
            {format(results === 1 ? shop.showResults.one : shop.showResults.many, { count: results })}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
