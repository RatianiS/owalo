"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { format } from "@/i18n/config";
import { optionValueText } from "@/i18n/options";
import type { ShopItem } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { currentQuery, writeQuery } from "./address";
import { CardGrid } from "./card-grid";
import { FilterBar } from "./filter-bar";
import { filterGroups, type Offer } from "./filter-groups";
import { FilterSheet } from "./filter-sheet";
import {
  NO_FILTERS,
  applyFilters,
  filtersQuery,
  readFilters,
  searchText,
  type FilterCategory,
  type Filters,
  type GridModel,
} from "./filters";
import { focusRing, primaryButton, quietButton, textLink } from "./styles";

/** Cards shown at first, and added each time the visitor nears the end — six rows of four. */
const PAGE = 24;

type ProductGridProps = {
  /** The cards of the collection, in the catalogue's order. */
  items: ShopItem[];
  categories: FilterCategory[];
  models: GridModel[];
};

/**
 * Owala's "Shop All": every colour as a card, with search, filters and sorting.
 * What narrows the grid down is written in the address (?q=…&size=…), which only
 * the browser knows — the page itself is built ahead of time and shows
 * everything until the browser takes over.
 */
export function ProductGrid(props: ProductGridProps) {
  return (
    <Suspense fallback={<Grid {...props} query="" />}>
      <GridFromAddress {...props} />
    </Suspense>
  );
}

function GridFromAddress(props: ProductGridProps) {
  return <Grid {...props} query={useSearchParams().toString()} />;
}

function Grid({ items, categories, models, query }: ProductGridProps & { query: string }) {
  const { messages } = useI18n();
  const { shop } = messages;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shown, setShown] = useState({ query, count: PAGE });
  const sentinel = useRef<HTMLDivElement>(null);

  // The address is the one place the filters live in: the header's search and shared links arrive there too.
  const filters = useMemo(() => readFilters(new URLSearchParams(query)), [query]);

  // Only what this collection has is on offer.
  const offer = useMemo<Offer>(() => {
    const handles = new Set(items.map((item) => item.handle));
    const sizes = new Map<string, number>();
    // Only bottles and mugs have a size to filter by: the sizes of spare parts name the bottles they fit, and
    // a pet bowl's cups are no size anyone looks for a bottle in.
    for (const item of items) if (item.size && item.oz !== null && item.kind === "drinkware") sizes.set(item.size, item.oz);
    return {
      categories: categories.filter((category) => category.products.some((handle) => handles.has(handle))),
      models: models.filter((model) => handles.has(model.handle)),
      sizes: [...sizes].sort((a, b) => a[1] - b[1]).map(([size]) => size),
    };
  }, [items, categories, models]);
  const hasPatterns = useMemo(() => items.some((item) => item.pattern), [items]);

  const texts = useMemo(() => new Map(items.map((item) => [item, searchText(item, messages)])), [items, messages]);
  const found = useMemo(
    () => applyFilters(items, filters, categories, (item) => texts.get(item) ?? ""),
    [items, filters, categories, texts],
  );

  // Another search or filter starts again from the first cards.
  const count = shown.query === query ? shown.count : PAGE;
  const more = found.length > count;

  const change = (partial: Partial<Filters>) => {
    // Built on what the address is about to say: a write that still waits must not be lost.
    const base = new URLSearchParams(currentQuery());
    writeQuery(filtersQuery({ ...readFilters(base), ...partial }, base));
  };

  // More cards as the visitor nears the end of the list.
  useEffect(() => {
    const mark = sentinel.current;
    if (!mark || !more) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setShown({ query, count: count + PAGE });
      },
      { rootMargin: "600px" },
    );
    observer.observe(mark);
    return () => observer.disconnect();
  }, [more, count, query]);

  const groups = filterGroups(filters, offer, messages, change);

  // Every filter in force as a chip that takes it away again.
  const categoryChosen = offer.categories.find((category) => category.handle === filters.category);
  const chips: { key: string; label: string; remove: Partial<Filters> }[] = [
    ...(filters.category
      ? [{ key: "category", label: categoryChosen?.name ?? filters.category, remove: { category: "" } }]
      : []),
    ...(filters.drinks ? [{ key: "drinks", label: messages.drinks[filters.drinks], remove: { drinks: null } }] : []),
    ...filters.models.map((handle) => ({
      key: `model-${handle}`,
      label: offer.models.find((model) => model.handle === handle)?.title ?? handle,
      remove: { models: filters.models.filter((other) => other !== handle) },
    })),
    ...filters.sizes.map((size) => ({
      key: `size-${size}`,
      label: optionValueText(size, messages),
      remove: { sizes: filters.sizes.filter((other) => other !== size) },
    })),
    ...(filters.patterns ? [{ key: "patterns", label: shop.patterns, remove: { patterns: false } }] : []),
    ...(filters.inStock ? [{ key: "stock", label: shop.hideSoldOut, remove: { inStock: false } }] : []),
  ];

  const results = format(found.length === 1 ? shop.results.one : shop.results.many, { count: found.length });

  return (
    <div>
      {filters.query && (
        <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-bold">
          {format(shop.searchFor, { query: filters.query })}
          <button type="button" onClick={() => change({ query: "" })} className={cn(textLink, "cursor-pointer text-sm")}>
            {shop.clearSearch}
          </button>
        </p>
      )}

      <div className="flex items-center justify-between gap-4 lg:mb-4">
        <p aria-live="polite" className="text-slate lg:text-[19px]">
          {results}
        </p>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSheetOpen(true)}
          className={cn(
            "inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-full bg-haze px-5 font-bold lg:hidden",
            focusRing,
          )}
        >
          {shop.filterAndSort}
          <SlidersHorizontal aria-hidden className="size-5" />
        </button>
      </div>

      <FilterBar groups={groups} filters={filters} hasPatterns={hasPatterns} onChange={change} className="hidden lg:flex" />

      {chips.length > 0 && (
        <ul aria-label={shop.activeFilters} className="mt-4 flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={() => change(chip.remove)}
                aria-label={format(shop.removeFilter, { filter: chip.label })}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-mist pr-2.5 pl-3.5 text-sm transition-colors hover:bg-haze",
                  focusRing,
                )}
              >
                {chip.label}
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => change(NO_FILTERS)} className={cn(textLink, "cursor-pointer px-1 text-sm")}>
              {shop.clearAll}
            </button>
          </li>
        </ul>
      )}

      <div className="mt-6 md:mt-10">
        {found.length > 0 ? (
          <CardGrid items={found.slice(0, count)} models={models} heading="h2" />
        ) : (
          <div className="py-16 text-center">
            <p className="text-xl font-bold">{shop.empty}</p>
            <p className="mt-2 text-slate">{shop.emptyHint}</p>
            <button
              type="button"
              onClick={() => change({ ...NO_FILTERS, query: "" })}
              className={cn(primaryButton, "mt-6 cursor-pointer")}
            >
              {shop.clearEverything}
            </button>
          </div>
        )}
      </div>

      {more && (
        <div ref={sentinel} className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setShown({ query, count: count + PAGE })}
            className={cn(quietButton, "cursor-pointer")}
          >
            {shop.loadMore}
          </button>
        </div>
      )}

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        groups={groups}
        filters={filters}
        hasPatterns={hasPatterns}
        results={found.length}
        onChange={change}
        onClear={() => change(NO_FILTERS)}
      />
    </div>
  );
}
