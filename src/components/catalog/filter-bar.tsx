"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { ChosenCount, nativeInput, type FilterGroup } from "./filter-groups";
import type { Filters } from "./filters";
import { focusRing } from "./styles";

/** A segment of the bar: as high as Owala's, and never breaking its label. */
const segment = "flex h-10 items-center gap-2 px-4 text-sm font-semibold whitespace-nowrap";

type FilterBarProps = {
  groups: FilterGroup[];
  filters: Filters;
  /** Whether the collection has printed designs to narrow down to. */
  hasPatterns: boolean;
  onChange: (change: Partial<Filters>) => void;
  className?: string;
};

/**
 * Owala's filter bar: one joined pill whose segments open a panel of options,
 * followed by the two switches. On phones the same options live in a sheet.
 */
export function FilterBar({ groups, filters, hasPatterns, onChange, className }: FilterBarProps) {
  const { messages } = useI18n();
  const bar = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);

  // A press anywhere else closes the open panel.
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !bar.current?.contains(event.target)) setOpen(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div
      ref={bar}
      role="group"
      aria-label={messages.shop.filters}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        // Back to the button the panel hangs from: the panel is about to go, and focus with it.
        bar.current?.querySelector<HTMLButtonElement>(`[aria-controls="filter-${open}"]`)?.focus();
        setOpen(null);
      }}
      className={cn("w-fit max-w-full items-stretch rounded-full border border-line bg-white", className)}
    >
      {groups.map((group, index) => {
        const Icon = group.icon;
        const isOpen = open === group.id;
        return (
          <div key={group.id} className={cn("relative", index > 0 && "border-l border-line")}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`filter-${group.id}`}
              onClick={() => setOpen(isOpen ? null : group.id)}
              className={cn(
                segment,
                "cursor-pointer transition-colors hover:bg-mist",
                index === 0 && "rounded-l-full",
                focusRing,
              )}
            >
              {/* Seven segments have to fit a small laptop: the icons come along only where there is room. */}
              <Icon aria-hidden className="hidden size-4 xl:block" />
              {group.label}
              {group.chosen.length === 1 && (
                <span className="max-w-28 truncate font-normal text-slate">{group.chosen[0]}</span>
              )}
              {group.chosen.length > 1 && <ChosenCount count={group.chosen.length} />}
              <ChevronDown aria-hidden className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && (
              <div
                id={`filter-${group.id}`}
                className="absolute top-full left-0 z-20 mt-2 max-h-[60vh] min-w-56 animate-drop-down overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-lg"
              >
                {group.control}
              </div>
            )}
          </div>
        );
      })}

      {hasPatterns && (
        <button
          type="button"
          aria-pressed={filters.patterns}
          onClick={() => onChange({ patterns: !filters.patterns })}
          className={cn(
            segment,
            "cursor-pointer border-l border-line transition-colors",
            filters.patterns ? "bg-ink text-white" : "hover:bg-mist",
            focusRing,
          )}
        >
          {messages.shop.patterns}
        </button>
      )}

      <label className={cn(segment, "cursor-pointer rounded-r-full border-l border-line transition-colors hover:bg-mist")}>
        {messages.shop.hideSoldOut}
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(event) => onChange({ inStock: event.target.checked })}
          className={nativeInput}
        />
      </label>
    </div>
  );
}
