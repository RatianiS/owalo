"use client";

import { useMemo, useState } from "react";
import { History, Search, Undo2, X } from "lucide-react";
import { savePrices, undoPrices } from "@/app/admin/prices/actions";
import { Discount } from "@/components/price";
import { formatDay, formatMoney } from "@/lib/admin/format";
import { MAX_PRICE, isPrice, operationText, priceAfter, type PriceOperation } from "@/lib/admin/price-math";
import type { AdminCategory, AdminPriceChange, PriceInput, PriceRow } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { parseOz } from "@/lib/volume";
import { ConfirmDialog, Modal } from "./modal";
import { card, checkbox, container, focusRing, iconButton, inputClass, inputSmallClass, successBox } from "./styles";
import { Badge, Button, Empty, ErrorNote, Field, PageHeader, Panel, Thumb } from "./ui";
import { useAction } from "./use-action";

/** How a change of many prices is asked for. */
const MODES = [
  { id: "percent", label: "პროცენტით" },
  { id: "amount", label: "ლარით" },
  { id: "exact", label: "ზუსტი ფასი" },
  { id: "formula", label: "ფორმულის ფასი" },
] as const;
type Mode = (typeof MODES)[number]["id"];

/** A number as typed: null for an empty field, NaN for what is no number. */
const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

type PricesManagerProps = {
  rows: PriceRow[];
  categories: AdminCategory[];
  /** The newest changes of prices, newest first. */
  history: AdminPriceChange[];
};

/**
 * The prices screen: every variant of the catalogue as a row, to be narrowed down by category, model, size
 * and search, ticked — across models, too — and repriced together: by a per cent, by so many lari, or to
 * one exact price. Nothing is saved before a table has shown what every price was and what it will be.
 * Under the list: what was changed lately, each change with the way back.
 */
export function PricesManager({ rows, categories, history }: PricesManagerProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [model, setModel] = useState("");
  const [size, setSize] = useState("");
  const [handOnly, setHandOnly] = useState(false);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [changing, setChanging] = useState(false);
  const [undoing, setUndoing] = useState<AdminPriceChange | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, run, clearError } = useAction();

  // ── narrowing the list down: each choice offers only what the ones before it leave ──
  const inCategory = useMemo(() => (category ? rows.filter((row) => row.categories.includes(category)) : rows), [rows, category]);
  const models = useMemo(() => [...new Map(inCategory.map((row) => [row.handle, row.title]))], [inCategory]);
  const activeModel = models.some(([handle]) => handle === model) ? model : "";
  const inModel = activeModel ? inCategory.filter((row) => row.handle === activeModel) : inCategory;
  const sizes = useMemo(() => {
    const found = [...new Set(inModel.flatMap((row) => row.size ?? []))];
    // Volumes smallest first; sizes that are no volume ("10 Pack") after them, as they come.
    return found.sort((a, b) => (parseOz(a) ?? Infinity) - (parseOz(b) ?? Infinity));
  }, [inModel]);
  const activeSize = sizes.includes(size) ? size : "";
  const words = query.toLowerCase().replace(/[®™'’]/g, "").split(/\s+/).filter(Boolean);
  const found = inModel.filter(
    (row) =>
      (!activeSize || row.size === activeSize) &&
      (!handOnly || (row.priceGel !== null && row.formulaGel !== null)) &&
      words.every((word) => `${row.title} ${row.label} ${row.sku}`.toLowerCase().replace(/[®™'’]/g, "").includes(word)),
  );

  // The rows by model, in the catalogue's order.
  const groups = useMemo(() => {
    const byModel = new Map<string, PriceRow[]>();
    for (const row of found) byModel.set(row.handle, [...(byModel.get(row.handle) ?? []), row]);
    return [...byModel.values()];
  }, [found]);

  // A variant that has left the catalogue since it was ticked no longer counts.
  const chosen = useMemo(() => rows.filter((row) => ticked.has(row.variantId)), [rows, ticked]);
  const foundTicked = found.filter((row) => ticked.has(row.variantId)).length;
  const handPriced = rows.filter((row) => row.priceGel !== null && row.formulaGel !== null).length;

  const tick = (ids: string[], on: boolean) => {
    setDone(null);
    setTicked((before) => {
      const after = new Set(before);
      for (const id of ids) {
        if (on) after.add(id);
        else after.delete(id);
      }
      return after;
    });
  };

  return (
    // While the bar of the ticked variants covers the foot of the screen, the page ends that much later.
    <div className={cn("space-y-5", chosen.length > 0 && "pb-28")}>
      <PageHeader title="ფასები" text={`${rows.length} ვარიანტი · ${handPriced} ხელით დაყენებული ფასით`} />

      <div className="space-y-3">
        <label className="relative block">
          <span className="sr-only">ძიება ფასებში</span>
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
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            <span className="sr-only">კატეგორია</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass}>
              <option value="">ყველა კატეგორია</option>
              {categories.map((entry) => (
                <option key={entry.handle} value={entry.handle}>
                  {entry.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">მოდელი</span>
            <select value={activeModel} onChange={(event) => setModel(event.target.value)} className={inputClass}>
              <option value="">ყველა მოდელი</option>
              {models.map(([handle, title]) => (
                <option key={handle} value={handle}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">ზომა</span>
            <select value={activeSize} onChange={(event) => setSize(event.target.value)} disabled={sizes.length === 0} className={inputClass}>
              <option value="">ყველა ზომა</option>
              {sizes.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" checked={handOnly} onChange={(event) => setHandOnly(event.target.checked)} className={checkbox} />
            მხოლოდ ხელით დაყენებული ფასით
          </label>
          <p className="ml-auto text-sm text-slate tabular-nums">ნაპოვნია {found.length}</p>
          {found.length > 0 && (
            <Button look="quiet" size="sm" onClick={() => tick(found.map((row) => row.variantId), foundTicked < found.length)}>
              {foundTicked < found.length ? `ყველა ნაპოვნის მონიშვნა (${found.length})` : "ნაპოვნის მონიშვნის მოხსნა"}
            </Button>
          )}
        </div>
      </div>

      {done && (
        <p role="status" className={successBox}>
          {done}
        </p>
      )}
      {error && !changing && !undoing && <ErrorNote>{error}</ErrorNote>}

      {rows.length === 0 ? (
        <Empty>კატალოგში ფასიანი ვარიანტი არ არის.</Empty>
      ) : found.length === 0 ? (
        <Empty>ამ პირობებით ვერაფერი მოიძებნა.</Empty>
      ) : (
        <div className="space-y-3">
          {groups.map((variants) => {
            const ids = variants.map((row) => row.variantId);
            const tickedHere = variants.filter((row) => ticked.has(row.variantId)).length;
            const prices = variants.map((row) => row.regularGel);
            const [low, high] = [Math.min(...prices), Math.max(...prices)];
            return (
              <section key={variants[0].handle} className={cn(card, "overflow-hidden")}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 bg-fog px-4 py-2 sm:px-5">
                  <input
                    type="checkbox"
                    checked={tickedHere === variants.length}
                    ref={(box) => {
                      // Some but not all: the box says so, which only a script can make it do.
                      if (box) box.indeterminate = tickedHere > 0 && tickedHere < variants.length;
                    }}
                    onChange={(event) => tick(ids, event.target.checked)}
                    className={checkbox}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="font-bold">{variants[0].title}</span>
                    <span className="ml-2 text-sm text-slate tabular-nums">
                      {variants.length} ვარიანტი · {low === high ? formatMoney(low) : `${low} – ${formatMoney(high)}`}
                    </span>
                  </span>
                </label>
                <ul className="divide-y divide-line">
                  {variants.map((row) => {
                    const on = ticked.has(row.variantId);
                    const byHand = row.priceGel !== null && row.formulaGel !== null;
                    return (
                      <li key={row.variantId} className={cn(on && "bg-mist")}>
                        <label className="flex cursor-pointer items-center gap-3 px-4 py-2 sm:px-5">
                          <input type="checkbox" checked={on} onChange={(event) => tick([row.variantId], event.target.checked)} className={checkbox} />
                          <Thumb path={row.image} size={40} className={cn(row.hidden && "opacity-50")} />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-bold">{row.label || row.sku}</span>
                              {byHand && <Badge tone="bg-sky-100 text-sky-900">ხელით</Badge>}
                              {row.hidden && <Badge tone="bg-haze text-slate">დამალული</Badge>}
                            </span>
                            <span className="block text-xs text-slate tabular-nums">
                              {row.sku}
                              {row.usd !== null && <> · ${row.usd}</>}
                              {byHand && <> · ფორმულით {formatMoney(row.formulaGel ?? 0)}</>}
                            </span>
                          </span>
                          <span className="shrink-0 text-right text-sm tabular-nums">
                            <span className="font-bold">{formatMoney(row.regularGel)}</span>
                            {row.discount > 0 && (
                              <span className="mt-0.5 flex items-center justify-end gap-1.5 text-xs text-crimson">
                                <Discount percent={row.discount} />
                                {formatMoney(row.gel)}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Panel title="ბოლო ცვლილებები" note={history.length > 0 ? "თითოეული ცვლილების გაუქმება შეიძლება" : undefined}>
        {history.length === 0 ? (
          <Empty>ფასი ჯერ არ შეცვლილა. აქ გამოჩნდება ყოველი ცვლილება: რა იყო და რა გახდა.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {history.map((entry) => (
              <li key={entry.id} className="py-3 first:pt-0 last:pb-0">
                <details className="group">
                  <summary className={cn("flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-lg [&::-webkit-details-marker]:hidden", focusRing)}>
                    <History aria-hidden className="size-4 shrink-0 text-steel" />
                    <span className="font-bold group-open:underline">{operationText(entry.operation)}</span>
                    <span className="text-sm text-slate tabular-nums">
                      {entry.items.length} ფასი · {formatDay(entry.day)}, {entry.time}
                      {entry.by && <> · {entry.by}</>}
                    </span>
                    {entry.undone ? (
                      <Badge tone="bg-haze text-slate">
                        გაუქმდა {formatDay(entry.undone.day)}: {entry.undone.restored} დაბრუნდა
                        {entry.undone.skipped > 0 && `, ${entry.undone.skipped} დარჩა`}
                      </Badge>
                    ) : (
                      <span className="ml-auto">
                        <Button
                          look="outline"
                          size="sm"
                          disabled={pending}
                          onClick={() => {
                            clearError();
                            setUndoing(entry);
                          }}
                        >
                          <Undo2 aria-hidden className="size-4" />
                          გაუქმება
                        </Button>
                      </span>
                    )}
                  </summary>
                  <ul className="mt-2 ml-7 space-y-1 border-l border-line pl-3 text-sm">
                    {entry.items.map((item) => (
                      <li key={item.variantId} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 text-slate">
                          {item.title}
                          {item.label && <> · {item.label}</>} <span className="text-xs">· {item.sku}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {item.beforeGel} → <span className="font-bold">{formatMoney(item.afterGel)}</span>
                          {item.after === null && <span className="ml-1 text-xs text-slate">ფორმულა</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {chosen.length > 0 && (
        <div
          role="region"
          aria-label="მონიშნული ვარიანტები"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur"
        >
          <div className={cn(container, "flex flex-wrap items-center gap-x-4 gap-y-2")}>
            <p className="flex items-center gap-1 text-sm font-bold">
              მონიშნულია {chosen.length}
              <button type="button" aria-label="მონიშვნის მოხსნა" onClick={() => setTicked(new Set())} className={iconButton}>
                <X aria-hidden className="size-5" />
              </button>
            </p>
            <div className="ml-auto">
              <Button
                look="primary"
                disabled={pending}
                onClick={() => {
                  clearError();
                  setDone(null);
                  setChanging(true);
                }}
              >
                ფასის შეცვლა
              </Button>
            </div>
          </div>
        </div>
      )}

      {changing && (
        <ChangeDialog
          rows={chosen}
          pending={pending}
          error={error}
          onClose={() => setChanging(false)}
          onSave={async (items, operation) => {
            const saved = await run(() => savePrices(items, operation));
            if (!saved) return;
            setChanging(false);
            setTicked(new Set());
            setDone(`შეიცვალა ${saved.data?.changed ?? items.length} ფასი. საიტზე უკვე ჩანს; ცვლილების გაუქმება ქვემოთ, ისტორიიდან შეიძლება.`);
          }}
        />
      )}

      {undoing && (
        <ConfirmDialog
          title="გავაუქმო ეს ცვლილება?"
          confirmLabel="ძველ ფასებზე დაბრუნება"
          cancelLabel="დახურვა"
          danger={false}
          pending={pending}
          error={error}
          onClose={() => setUndoing(null)}
          onConfirm={async () => {
            const undone = await run(() => undoPrices(undoing.id));
            if (!undone) return;
            setUndoing(null);
            const { restored = 0, skipped = 0 } = undone.data ?? {};
            setDone(`დაბრუნდა ${restored} ფასი${skipped > 0 ? `; ${skipped} მას შემდეგ ისევ შეიცვალა და ხელუხლებელი დარჩა` : ""}.`);
          }}
        >
          <p>
            „{operationText(undoing.operation)}“ — {undoing.items.length} ფასი, {formatDay(undoing.day)}. ყოველი ვარიანტი დაუბრუნდება იმ ფასს,
            რომელიც ამ ცვლილებამდე ჰქონდა. ვარიანტი, რომლის ფასიც მას შემდეგ ისევ შეიცვალა, ხელუხლებელი დარჩება.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

type ChangeDialogProps = {
  /** The ticked variants. */
  rows: PriceRow[];
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (items: PriceInput[], operation: PriceOperation) => void;
};

/** What a ticked variant would cost after the change, and whether that is a change at all. */
type Preview = {
  row: PriceRow;
  /** The regular price it would have; null where what was typed for it is no price. */
  afterGel: number | null;
  /** What would be stored as its price by hand: a number, or null for "none — the formula's". */
  priceGel: number | null;
  changes: boolean;
};

/**
 * Asks how the ticked prices are to change and shows, before anything is saved, what each of them was and
 * what it becomes. Any price of the table can still be corrected by hand; what is saved is what the table says.
 */
function ChangeDialog({ rows, pending, error, onClose, onSave }: ChangeDialogProps) {
  const [mode, setMode] = useState<Mode>("percent");
  const [down, setDown] = useState(false);
  const [typed, setTyped] = useState("");
  // Prices that come of a per cent are seldom round: they are brought to 5 or 9 unless told otherwise.
  const [rounded, setRounded] = useState(true);
  // What was typed over a price of the table, by variant.
  const [corrected, setCorrected] = useState<Record<string, string>>({});

  /** Starting over: another way of changing makes the corrections of the last one meaningless. */
  const ask = (change: () => void) => {
    change();
    setCorrected({});
  };

  const amount = typedNumber(typed);
  const valid = amount !== null && Number.isFinite(amount) && amount > 0;
  const operation: PriceOperation | null =
    mode === "formula"
      ? { kind: "formula" }
      : !valid
        ? null
        : mode === "exact"
          ? isPrice(amount)
            ? { kind: "exact", value: amount }
            : null
          : { kind: mode, value: down ? -amount : amount, rounded };

  const previews = rows.map((row): Preview => {
    if (mode === "formula") {
      // Only a price set by hand over a dollar price can be taken away.
      const changes = row.priceGel !== null && row.formulaGel !== null;
      return { row, afterGel: changes ? row.formulaGel : row.regularGel, priceGel: null, changes };
    }
    const over = corrected[row.variantId];
    if (over !== undefined) {
      const price = typedNumber(over);
      if (!isPrice(price)) return { row, afterGel: null, priceGel: null, changes: false };
      return { row, afterGel: price, priceGel: price, changes: price !== row.regularGel || (mode === "exact" && row.priceGel !== price) };
    }
    const computed = operation ? priceAfter(row.regularGel, operation) : row.regularGel;
    const afterGel = computed ?? row.regularGel;
    // An exact price is set by hand even where it is the price the formula gives: it then stays when Owala's changes.
    const changes = operation !== null && (afterGel !== row.regularGel || (mode === "exact" && row.priceGel !== afterGel));
    return { row, afterGel, priceGel: afterGel, changes };
  });
  const changing = previews.filter((preview) => preview.changes);
  const invalid = previews.some((preview) => preview.afterGel === null);
  const anyCorrected = Object.keys(corrected).length > 0;

  const save = () => {
    if (invalid || changing.length === 0) return;
    onSave(
      changing.map(({ row, priceGel }) => ({ handle: row.handle, variantId: row.variantId, priceGel })),
      // Prices typed one by one, with nothing asked of all of them, are a change "by hand".
      operation ?? { kind: "manual" },
    );
  };

  return (
    <Modal
      title="ფასის შეცვლა"
      text={`${rows.length} მონიშნული ვარიანტი. ახალი ფასი ხელით დაყენებულად ინახება: სინქრონიზაცია მას არ ცვლის.`}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            დახურვა
          </Button>
          <Button type="submit" look="primary" disabled={pending || invalid || changing.length === 0}>
            {pending ? "ინახება…" : changing.length > 0 ? `შენახვა (${changing.length})` : "შენახვა"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div role="radiogroup" aria-label="როგორ შეიცვალოს" className="flex flex-wrap gap-2">
          {MODES.map((entry) => (
            <label key={entry.id} className="relative cursor-pointer">
              <input
                type="radio"
                name="price-mode"
                value={entry.id}
                checked={mode === entry.id}
                onChange={() =>
                  ask(() => {
                    setMode(entry.id);
                    setRounded(entry.id === "percent");
                    setTyped("");
                  })
                }
                className="peer sr-only"
              />
              <span
                className={cn(
                  "inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition-colors",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                  mode === entry.id ? "bg-ink text-white" : "bg-haze text-ink hover:bg-line",
                )}
              >
                {entry.label}
              </span>
            </label>
          ))}
        </div>

        {(mode === "percent" || mode === "amount") && (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div role="radiogroup" aria-label="მიმართულება" className="flex gap-2">
                {[
                  { value: false, label: "გაზრდა" },
                  { value: true, label: "შემცირება" },
                ].map((entry) => (
                  <label key={entry.label} className="relative cursor-pointer">
                    <input type="radio" name="price-direction" checked={down === entry.value} onChange={() => ask(() => setDown(entry.value))} className="peer sr-only" />
                    <span
                      className={cn(
                        "inline-flex h-12 items-center rounded-xl border px-4 text-sm font-bold transition-colors",
                        "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                        down === entry.value ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:bg-mist",
                      )}
                    >
                      {entry.label}
                    </span>
                  </label>
                ))}
              </div>
              <label className="relative block min-w-28 flex-1">
                <span className="sr-only">{mode === "percent" ? "რამდენი პროცენტით" : "რამდენი ლარით"}</span>
                <input
                  value={typed}
                  onChange={(event) => ask(() => setTyped(event.target.value))}
                  inputMode="decimal"
                  autoFocus
                  placeholder={mode === "percent" ? "მაგ. 10" : "მაგ. 20"}
                  maxLength={7}
                  className={cn(inputClass, "pr-10 text-right tabular-nums")}
                />
                <span aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-slate">
                  {mode === "percent" ? "%" : "₾"}
                </span>
              </label>
            </div>
            <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" checked={rounded} onChange={(event) => ask(() => setRounded(event.target.checked))} className={checkbox} />
              დამრგვალდეს 5-ზე ან 9-ზე დაბოლოებამდე
            </label>
          </>
        )}

        {mode === "exact" && (
          <Field label="ფასი, ₾" hint="მთელი რიცხვი. ყველა მონიშნულ ვარიანტს ეს ფასი დაედება; ფასდაკლება, თუ აქვს, მას ზემოდან რჩება.">
            <input
              value={typed}
              onChange={(event) => ask(() => setTyped(event.target.value))}
              inputMode="numeric"
              autoFocus
              maxLength={6}
              className={cn(inputClass, "tabular-nums")}
            />
          </Field>
        )}

        {mode === "formula" && (
          <p className="rounded-xl bg-fog px-4 py-3 text-sm text-slate">
            ხელით დაყენებული ფასი მოიხსნება და ვარიანტს დაუბრუნდება ის ფასი, რომელიც Owala-ს დოლარის ფასიდან ფორმულით გამოდის. ამის
            შემდეგ ფასი Owala-ს ფასს მიჰყვება.
          </p>
        )}

        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-bold">იყო → გახდება</h3>
            <p className="text-sm text-slate tabular-nums">
              {changing.length} იცვლება · {rows.length - changing.length} უცვლელი
              {anyCorrected && " · ხელით ჩასწორებულით"}
            </p>
          </div>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {previews.map(({ row, afterGel, changes }) => (
              <li key={row.variantId} className={cn("flex items-center gap-3 px-3 py-2 text-sm", !changes && "text-slate")}>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate", changes && "font-bold")}>
                    {row.title}
                    {row.label && <span className="font-normal text-slate"> · {row.label}</span>}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formatMoney(row.regularGel)} →</span>
                {mode === "formula" ? (
                  <span className={cn("w-20 shrink-0 text-right tabular-nums", changes && "font-bold")}>{formatMoney(afterGel ?? row.regularGel)}</span>
                ) : (
                  <label className="relative block w-24 shrink-0">
                    <span className="sr-only">
                      {row.title} {row.label}: ახალი ფასი
                    </span>
                    <input
                      value={corrected[row.variantId] ?? String(afterGel ?? "")}
                      onChange={(event) => setCorrected((before) => ({ ...before, [row.variantId]: event.target.value }))}
                      inputMode="numeric"
                      maxLength={6}
                      aria-invalid={afterGel === null}
                      // A ring, not a border: the field has a border colour of its own, and two would be a toss-up.
                      className={cn(inputSmallClass, "pr-7 text-right tabular-nums", changes && "font-bold", afterGel === null && "ring-2 ring-rose-400")}
                    />
                    <span aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate">
                      ₾
                    </span>
                  </label>
                )}
              </li>
            ))}
          </ul>
          {invalid && <p className="mt-2 text-sm text-rose-800">ფასი უნდა იყოს მთელი რიცხვი ლარში, 1-დან {MAX_PRICE}-მდე.</p>}
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}
