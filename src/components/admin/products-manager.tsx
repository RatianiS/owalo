"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Eye, EyeOff, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { deleteProduct, hideProduct, restoreProduct } from "@/app/admin/products/actions";
import { Discount } from "@/components/price";
import { KIND_LABELS, formatDay, formatMoney } from "@/lib/admin/format";
import type { AdminProductSummary } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { ConfirmDialog } from "./modal";
import { buttonClass, card, focusRing, iconButton, inputClass } from "./styles";
import { Badge, Empty, ErrorNote, PageHeader, Thumb } from "./ui";
import { useAction } from "./use-action";

/** The ways to narrow the list down, in the order of their chips. "all" is everything that is not deleted. */
const FILTERS = [
  { id: "all", label: "ყველა", test: (product: AdminProductSummary) => !product.deleted },
  { id: "hidden", label: "დამალული", test: (product: AdminProductSummary) => !product.deleted && (product.hidden || product.hiddenVariants > 0) },
  { id: "sale", label: "ფასდაკლებით", test: (product: AdminProductSummary) => !product.deleted && product.discounted > 0 },
  { id: "priced", label: "ხელით ფასით", test: (product: AdminProductSummary) => !product.deleted && product.handPriced > 0 },
  { id: "manual", label: "ხელით დამატებული", test: (product: AdminProductSummary) => !product.deleted && product.source === "manual" },
  { id: "gone", label: "Owala-ზე აღარ არის", test: (product: AdminProductSummary) => !product.deleted && product.gone },
  { id: "deleted", label: "წაშლილი", test: (product: AdminProductSummary) => product.deleted },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

/** "185 ₾" or "185 – 249 ₾"; nothing for a model without a priced variant. */
function priceRange({ minGel, maxGel }: AdminProductSummary): string | null {
  if (minGel === null || maxGel === null) return null;
  return minGel === maxGel ? formatMoney(minGel) : `${minGel} – ${formatMoney(maxGel)}`;
}

type ProductsManagerProps = {
  products: AdminProductSummary[];
  /** The day of the last sync with owalalife.com, "YYYY-MM-DD"; null while the database has no catalogue. */
  syncedAt: string | null;
};

/** The products screen: every model as a row — to find, to hide and show, to delete and bring back, and to open. */
export function ProductsManager({ products, syncedAt }: ProductsManagerProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [removing, setRemoving] = useState<AdminProductSummary | null>(null);
  // The row whose button was pressed: only it says that it is at work.
  const [busy, setBusy] = useState<string | null>(null);
  const { pending, error, run, clearError } = useAction();

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map(({ id, test }) => [id, products.filter(test).length])) as Record<FilterId, number>,
    [products],
  );
  // A filter that has emptied — its last deleted model was restored — falls back to everything.
  const active = counts[filter] > 0 ? filter : "all";
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const test = FILTERS.find(({ id }) => id === active)?.test ?? FILTERS[0].test;
  const found = products.filter((product) => test(product) && words.every((word) => product.search.includes(word)));

  const act = async (handle: string, action: () => ReturnType<typeof hideProduct>) => {
    setBusy(handle);
    const done = await run(action);
    setBusy(null);
    return done !== null;
  };

  const variants = products.reduce((sum, product) => sum + (product.deleted ? 0 : product.variants), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="პროდუქტები"
        text={
          <>
            {counts.all} მოდელი · {variants} ვარიანტი
            {syncedAt && <> · Owala-სთან ბოლოს შედარდა {formatDay(syncedAt)}</>}
          </>
        }
      >
        <Link href="/admin/products/new" prefetch={false} className={buttonClass("primary")}>
          <Plus aria-hidden className="size-4" />
          პროდუქტის დამატება
        </Link>
      </PageHeader>

      <div className="space-y-3">
        <label className="relative block">
          <span className="sr-only">ძიება პროდუქტებში</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="მოძებნე სახელით, ფერით ან კოდით"
            enterKeyHint="search"
            className={cn(inputClass, "pl-12")}
          />
        </label>

        <div role="group" aria-label="ფილტრი" className="flex flex-wrap gap-2">
          {FILTERS.filter(({ id }) => id === "all" || counts[id] > 0).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === active}
              onClick={() => setFilter(id)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm whitespace-nowrap transition-colors",
                id === active ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
                focusRing,
              )}
            >
              {label}
              <span className={cn("tabular-nums", id === active ? "text-white/70" : "text-slate")}>{counts[id]}</span>
            </button>
          ))}
        </div>
      </div>

      {error && !removing && <ErrorNote>{error}</ErrorNote>}

      {products.length === 0 ? (
        <Empty>
          კატალოგი ჯერ ცარიელია. Owala-ს პროდუქტების ჩასატვირთად გაუშვი <code className="text-ink">npm run catalog:import</code>, ან
          დაამატე საკუთარი პროდუქტი.
        </Empty>
      ) : found.length === 0 ? (
        <Empty>ამ პირობებით ვერაფერი მოიძებნა.</Empty>
      ) : (
        <ul className="space-y-2">
          {found.map((product) => {
            const prices = priceRange(product);
            const working = pending && busy === product.handle;
            return (
              <li key={product.handle} className={cn(card, "flex items-center gap-1 p-2 sm:gap-2 sm:p-3", working && "opacity-60")}>
                <Link
                  href={`/admin/products/${product.handle}`}
                  // One page per model, each a question to the database: none is fetched before it is asked for.
                  prefetch={false}
                  className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1", focusRing)}
                >
                  <Thumb path={product.image} size={56} className={cn(product.shown === 0 && "opacity-50")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-bold text-pretty">{product.title}</span>
                      {product.deleted && <Badge tone="bg-rose-100 text-rose-900">წაშლილი</Badge>}
                      {!product.deleted && product.hidden && <Badge tone="bg-haze text-slate">დამალული</Badge>}
                      {!product.deleted && product.gone && <Badge tone="bg-amber-100 text-amber-900">Owala-ზე აღარ არის</Badge>}
                      {product.source === "manual" && <Badge tone="bg-sky-100 text-sky-900">ხელით დამატებული</Badge>}
                      {product.discountPercent !== null && <Discount percent={product.discountPercent} />}
                    </span>
                    <span className="mt-0.5 block text-sm text-slate">
                      {KIND_LABELS[product.kind]} · {product.variants} ვარიანტი
                      {prices && <> · {prices}</>}
                    </span>
                    {(product.pending > 0 || product.hiddenVariants > 0 || product.handPriced > 0 || (product.discounted > 0 && product.discountPercent === null)) && (
                      <span className="block text-xs text-slate">
                        {[
                          product.pending > 0 && `${product.pending} ახალი ვარიანტი ელოდება დადასტურებას`,
                          product.hiddenVariants > 0 && `${product.hiddenVariants} დამალული ვარიანტი`,
                          product.handPriced > 0 && `${product.handPriced} ხელით ფასით`,
                          product.discounted > 0 && product.discountPercent === null && `${product.discounted} ფასდაკლებით`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-steel max-sm:hidden" />
                </Link>

                {product.deleted ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => act(product.handle, () => restoreProduct(product.handle))}
                    className={buttonClass("outline", "sm")}
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    აღდგენა
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={product.hidden ? `${product.title}: საიტზე გამოჩენა` : `${product.title}: საიტიდან დამალვა`}
                      title={product.hidden ? "საიტზე გამოჩენა" : "საიტიდან დამალვა"}
                      onClick={() => act(product.handle, () => hideProduct(product.handle, !product.hidden))}
                      className={iconButton}
                    >
                      {product.hidden ? <EyeOff aria-hidden className="size-5 text-slate" /> : <Eye aria-hidden className="size-5" />}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={`${product.title}: წაშლა`}
                      title="წაშლა"
                      onClick={() => {
                        clearError();
                        setRemoving(product);
                      }}
                      className={iconButton}
                    >
                      <Trash2 aria-hidden className="size-5" />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {removing && (
        <ConfirmDialog
          title={`წავშალო „${removing.title}“?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (await act(removing.handle, () => deleteProduct(removing.handle))) setRemoving(null);
          }}
        >
          {removing.source === "manual" || removing.gone ? (
            <p>მოდელი და მისი ყველა ვარიანტი სამუდამოდ წაიშლება. ძველ შეკვეთებში მისი სახელი და ფასი დარჩება.</p>
          ) : (
            <p>
              მოდელი საიტიდან და ამ სიიდან გაქრება. Owala-სთან სინქრონიზაცია მას უკან არ დააბრუნებს; აღდგენა შეგიძლია ფილტრიდან
              „წაშლილი“. ძველ შეკვეთებში მისი სახელი და ფასი დარჩება.
            </p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
