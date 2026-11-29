"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, ClipboardList, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { deletePurchase, savePurchase } from "@/app/admin/stock/actions";
import { BASIS_LABELS, COST_LABELS, STATUS_LABELS, formatMoney, formatPercent, formatUsd } from "@/lib/admin/format";
import type { AdminPurchase, LotTake, PickerItem, PurchaseInput, WaitingLine } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { COST_BASES, COST_KINDS, CURRENCIES, landedCosts, margin, type CostBasis, type CostKind, type Currency } from "@/lib/stock";
import { ConfirmDialog } from "./modal";
import { buttonClass, checkbox, container, focusRing, iconButton, inputClass, inputSmallClass, textareaClass } from "./styles";
import { Badge, Button, Empty, ErrorNote, Field, PageHeader, Panel, Thumb } from "./ui";
import { useAction } from "./use-action";

/** How many of the catalogue's variants a search shows at once. */
const SHOWN = 20;

/** A line of the purchase as the form holds it. */
type Line = {
  /** Names the line on the screen. */
  id: string;
  /** For a line the purchase has already: its id there. */
  lineId?: string;
  handle: string;
  variantId: string;
  title: string;
  label: string;
  sku: string;
  image: string;
  quantity: number;
  /** The price of one piece in dollars, as typed. */
  unitUsd: string;
  /** Pieces that orders and losses have already taken out of it: it cannot have fewer. */
  taken: number;
  takes: LotTake[];
  /** The waiting lines of open orders its pieces go to first, by their key. */
  serve: string[];
};

/** A cost of bringing the purchase over, as the form holds it. */
type Cost = { id: string; kind: CostKind; label: string; amount: string; currency: Currency; basis: CostBasis };

/** A number as typed: null for an empty field, NaN for what is no number. */
const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

/** The same for sums on the screen: whatever is no number counts as nothing. */
const amountOf = (value: string) => {
  const number = typedNumber(value);
  return number !== null && Number.isFinite(number) && number > 0 ? number : 0;
};

let made = 0;
/** A name for a row made on the screen; it never reaches the server. */
const rowId = () => `row-${(made += 1)}`;

type PurchaseFormProps = {
  /** The purchase to change; null for a new one. */
  purchase: AdminPurchase | null;
  /** Everything a purchase can be made of: the catalogue's variants, with their prices of today. */
  items: PickerItem[];
  /** The lines of open orders that still lack pieces. */
  waiting: WaitingLine[];
  /** The rate of the purchase before this one. */
  lastRate: number | null;
  /** Start with everything the open orders wait for. */
  fill: boolean;
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
};

/**
 * The page a purchase is written down on: what was bought — each variant with how many and for how many
 * dollars —, at what rate, and what it cost to bring over. The form works out, as it is filled in, what
 * every piece comes to in full, and sets that against the price the piece sells for.
 *
 * A line can say which waiting orders its pieces are for: they are taken for those orders as the purchase is
 * saved, and the rest is the shop's free stock.
 */
export function PurchaseForm({ purchase, items, waiting, lastRate, fill, today }: PurchaseFormProps) {
  const router = useRouter();
  const { pending, error, run, clearError } = useAction();
  const catalogue = useMemo(() => new Map(items.map((item) => [item.variantId, item])), [items]);
  const waitingFor = useMemo(() => {
    const byVariant = new Map<string, WaitingLine[]>();
    for (const line of waiting) byVariant.set(line.variantId, [...(byVariant.get(line.variantId) ?? []), line]);
    return byVariant;
  }, [waiting]);

  /** A line for a variant of the catalogue, bought for the orders that wait for it. */
  const lineOf = (item: PickerItem, quantity: number, serve: string[]): Line => ({
    id: rowId(),
    handle: item.handle,
    variantId: item.variantId,
    title: item.title,
    label: item.label,
    sku: item.sku,
    image: item.image,
    quantity,
    // What Owala asks for it: the shop pays that, or types what it paid.
    unitUsd: item.usd === null ? "" : String(item.usd),
    taken: 0,
    takes: [],
    serve,
  });

  /** One line for every variant the open orders lack, as many pieces as they lack, that the form does not have yet. */
  const linesForOrders = (have: Line[]): Line[] =>
    [...waitingFor].flatMap(([variantId, lines]) => {
      const item = catalogue.get(variantId);
      if (!item || have.some((line) => line.variantId === variantId)) return [];
      return lineOf(item, lines.reduce((sum, line) => sum + line.short, 0), lines.map((line) => line.key));
    });

  const [lines, setLines] = useState<Line[]>(() =>
    purchase
      ? purchase.lines.map((line) => ({
          id: line.lineId,
          lineId: line.lineId,
          handle: line.handle,
          variantId: line.variantId,
          title: line.title,
          label: line.label,
          sku: line.sku,
          image: line.image,
          quantity: line.quantity,
          unitUsd: String(line.unitUsd),
          taken: line.reserved + line.sold + line.lost,
          takes: line.takes,
          serve: [],
        }))
      : fill
        ? linesForOrders([])
        : [],
  );
  const [costs, setCosts] = useState<Cost[]>(() =>
    (purchase?.costs ?? []).map((cost) => ({ id: cost.id, kind: cost.kind, label: cost.label, amount: String(cost.amount), currency: cost.currency, basis: cost.basis })),
  );
  const [purchasedAt, setPurchasedAt] = useState(purchase?.purchasedAt ?? today);
  const [arrived, setArrived] = useState(purchase ? purchase.arrivedAt !== null : true);
  const [arrivedAt, setArrivedAt] = useState(purchase?.arrivedAt ?? today);
  const [rate, setRate] = useState(purchase ? String(purchase.usdRate) : lastRate ? String(lastRate) : "");
  const [note, setNote] = useState(purchase?.note ?? "");
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState(false);
  // Stays true while the list of purchases loads: the button must not save a second time meanwhile.
  const [saved, setSaved] = useState(false);

  // ── the catalogue to pick from ──
  const searchable = useMemo(
    () => items.map((item) => ({ item, text: `${item.title} ${item.label} ${item.sku}`.toLowerCase().replace(/[®™'’]/g, "") })),
    [items],
  );
  const words = query.toLowerCase().replace(/[®™'’]/g, "").split(/\s+/).filter(Boolean);
  const matches = words.length > 0 ? searchable.filter(({ text }) => words.every((word) => text.includes(word))) : [];

  const add = (item: PickerItem) =>
    setLines((before) => {
      // The same variant picked twice is one line with one piece more — unless it is a line of the stored purchase.
      const same = before.find((line) => line.variantId === item.variantId && !line.lineId);
      if (same) return before.map((line) => (line === same ? { ...line, quantity: Math.min(9999, line.quantity + 1) } : line));
      return [...before, lineOf(item, 1, [])];
    });
  const change = (id: string, patch: Partial<Line>) => setLines((before) => before.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  const changeCost = (id: string, patch: Partial<Cost>) => setCosts((before) => before.map((cost) => (cost.id === id ? { ...cost, ...patch } : cost)));

  // ── the figures: the very arithmetic the server stores ──
  const usdRate = amountOf(rate);
  const counted = costs.filter((cost) => amountOf(cost.amount) > 0);
  const figures = landedCosts(
    lines.map((line) => ({ quantity: line.quantity, unitUsd: amountOf(line.unitUsd) })),
    counted.map((cost) => ({ amount: amountOf(cost.amount), currency: cost.currency, basis: cost.basis })),
    usdRate,
  );
  const costGel = new Map(counted.map((cost, index) => [cost.id, figures.costs[index]]));
  const fillable = linesForOrders(lines);

  const submit = async () => {
    const input: PurchaseInput = {
      ...(purchase && { id: purchase.id }),
      purchasedAt,
      arrivedAt: arrived ? arrivedAt || today : null,
      usdRate: typedNumber(rate),
      lines: lines.map((line) => ({
        ...(line.lineId ? { lineId: line.lineId } : { handle: line.handle, variantId: line.variantId }),
        quantity: line.quantity,
        unitUsd: typedNumber(line.unitUsd),
        serve: (waitingFor.get(line.variantId) ?? []).filter((target) => line.serve.includes(target.key)).map(({ orderId, lineId }) => ({ orderId, lineId })),
      })),
      costs: costs.map((cost) => ({ kind: cost.kind, label: cost.label, amount: typedNumber(cost.amount), currency: cost.currency, basis: cost.basis })),
      note,
    };
    if (!(await run(() => savePurchase(input)))) return;
    setSaved(true);
    router.push("/admin/stock/purchases");
  };

  const busy = pending || saved;
  const anyTaken = lines.some((line) => line.taken > 0);

  return (
    <>
      <form
        className="mx-auto max-w-3xl space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Link href="/admin/stock/purchases" prefetch={false} className={cn("inline-flex items-center gap-1.5 rounded-sm text-sm hover:underline", focusRing)}>
          <ArrowLeft aria-hidden className="size-4" />
          შესყიდვები
        </Link>
        <PageHeader
          title={purchase ? `შესყიდვა ${purchase.number}` : "შესყიდვის ჩაწერა"}
          text={purchase ? undefined : "ჩაწერე, რა შეიძინე, რა ფასად და რა დაჯდა ჩამოტანა — ერთი ცალის თვითღირებულებას ფორმა თავად დაითვლის."}
        />

        <Panel title="თარიღი და კურსი">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="შესყიდვის თარიღი">
              <input type="date" value={purchasedAt} onChange={(event) => setPurchasedAt(event.target.value)} required className={inputClass} />
            </Field>
            <Field label="დოლარის კურსი, ₾" hint="რამდენ ლარად დაგიჯდა ერთი დოლარი — მაგ. 2.72.">
              <input
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                inputMode="decimal"
                required
                placeholder="2.70"
                maxLength={8}
                className={cn(inputClass, "tabular-nums")}
              />
            </Field>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-1.5 text-sm font-bold">სად არის ახლა</legend>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { value: true, label: "ჩამოვიდა" },
                { value: false, label: "გზაშია" },
              ].map((entry) => (
                <label key={entry.label} className="relative cursor-pointer">
                  <input type="radio" name="arrived" checked={arrived === entry.value} onChange={() => setArrived(entry.value)} className="peer sr-only" />
                  <span
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold transition-colors",
                      "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                      arrived === entry.value ? "bg-ink text-white" : "bg-haze text-ink hover:bg-line",
                    )}
                  >
                    {entry.label}
                  </span>
                </label>
              ))}
              {arrived && (
                <label className="min-w-40 flex-1 sm:max-w-52">
                  <span className="sr-only">ჩამოსვლის თარიღი</span>
                  <input type="date" value={arrivedAt} onChange={(event) => setArrivedAt(event.target.value)} required className={inputClass} />
                </label>
              )}
            </div>
            <p className="mt-1.5 text-sm text-slate">
              {arrived ? "ჩამოსული ცალები მარაგში ითვლება." : "გზაში მყოფი ცალები მარაგად ჯერ არ ითვლება, მაგრამ შეკვეთას უკვე შეიძლება მიებას."}
            </p>
          </fieldset>
        </Panel>

        <Panel title="რა შეიძინე" note={lines.length > 0 ? `${figures.pieces} ცალი` : undefined}>
          {lines.length === 0 ? (
            <Empty>ჯერ არაფერია არჩეული. მოძებნე პროდუქტი ქვემოთ და დააჭირე დასამატებლად.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {lines.map((line, index) => {
                const figure = figures.lines[index];
                const sellGel = catalogue.get(line.variantId)?.gel ?? null;
                const earned = sellGel !== null && usdRate > 0 ? margin(sellGel, figure.unitCostGel) : null;
                const targets = waitingFor.get(line.variantId) ?? [];
                return (
                  <li key={line.id} className="py-3 first:pt-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <Thumb path={line.image} size={48} />
                      <p className="min-w-40 flex-1 text-sm">
                        <span className="font-bold">{line.title}</span>
                        {line.label && <span className="text-slate"> · {line.label}</span>}
                        <span className="block text-xs text-slate">{line.sku}</span>
                      </p>
                      <div className="flex items-center gap-2">
                        <div role="group" aria-label={`${line.title}: რაოდენობა`} className="inline-flex h-10 items-center rounded-full border border-line bg-white">
                          <button
                            type="button"
                            aria-label="ნაკლები"
                            disabled={line.quantity <= Math.max(1, line.taken)}
                            onClick={() => change(line.id, { quantity: line.quantity - 1 })}
                            className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing)}
                          >
                            <Minus aria-hidden className="size-4" />
                          </button>
                          <output className="min-w-6 text-center text-sm font-bold tabular-nums">{line.quantity}</output>
                          <button
                            type="button"
                            aria-label="მეტი"
                            disabled={line.quantity >= 9999}
                            onClick={() => change(line.id, { quantity: line.quantity + 1 })}
                            className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing)}
                          >
                            <Plus aria-hidden className="size-4" />
                          </button>
                        </div>
                        <label className="relative block w-28">
                          <span className="sr-only">{line.title}: ერთი ცალის ფასი დოლარში</span>
                          <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate">
                            $
                          </span>
                          <input
                            value={line.unitUsd}
                            onChange={(event) => change(line.id, { unitUsd: event.target.value })}
                            inputMode="decimal"
                            maxLength={9}
                            className={cn(inputSmallClass, "pl-7 text-right tabular-nums")}
                          />
                        </label>
                        <button
                          type="button"
                          aria-label={`${line.title}: ამოღება`}
                          title={line.taken > 0 ? "ამ სტრიქონის ცალები უკვე აღებულია — ამოღება არ შეიძლება" : "ამოღება"}
                          disabled={line.taken > 0}
                          onClick={() => setLines((before) => before.filter((other) => other.id !== line.id))}
                          className={iconButton}
                        >
                          <X aria-hidden className="size-5" />
                        </button>
                      </div>
                    </div>

                    {/* What a piece comes to, and what is left when it is sold at today's price. */}
                    <p className="mt-2 text-xs text-slate tabular-nums sm:ml-[60px]">
                      {usdRate > 0 ? (
                        <>
                          თვითღირებულება <span className="font-bold text-ink">{formatMoney(figure.unitCostGel)}</span> / ცალი
                          {figure.sharedGel > 0 && <> (ხარჯებიდან {formatMoney(figure.sharedGel)} სტრიქონზე)</>}
                          {sellGel !== null && <> · გასაყიდი ფასი {formatMoney(sellGel)}</>}
                          {earned && (
                            <>
                              {" "}
                              · მოგება{" "}
                              <span className={cn("font-bold", earned.profitGel < 0 ? "text-crimson" : "text-emerald-800")}>
                                {formatMoney(earned.profitGel)}
                                {earned.percent !== null && ` (${formatPercent(earned.percent)})`}
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        "თვითღირებულების დასათვლელად მიუთითე დოლარის კურსი."
                      )}
                    </p>

                    {line.takes.length > 0 && (
                      <p className="mt-1.5 text-xs text-slate sm:ml-[60px]">
                        უკვე აღებულია:{" "}
                        {line.takes.map((take, at) => (
                          <span key={take.orderId}>
                            {at > 0 && ", "}
                            <Link href={`/admin/orders/${take.orderId}`} prefetch={false} className={cn("rounded-sm font-bold underline underline-offset-2", focusRing)}>
                              {take.number}
                            </Link>{" "}
                            {take.customerName} — {take.quantity} ც. ({STATUS_LABELS[take.status]})
                          </span>
                        ))}
                      </p>
                    )}

                    {targets.length > 0 && (
                      <fieldset className="mt-2 sm:ml-[60px]">
                        <legend className="mb-1 text-xs font-bold">ამ ფერს ელოდება შეკვეთა — ცალები ჯერ მას მიებას:</legend>
                        <div className="flex flex-wrap gap-2">
                          {targets.map((target) => {
                            const on = line.serve.includes(target.key);
                            return (
                              <label
                                key={target.key}
                                className={cn(
                                  "flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs transition-colors",
                                  on ? "bg-emerald-100 text-emerald-900" : "bg-haze text-ink",
                                )}
                              >
                                <input
                                  type="checkbox"
                                  checked={on}
                                  onChange={(event) =>
                                    change(line.id, { serve: event.target.checked ? [...line.serve, target.key] : line.serve.filter((key) => key !== target.key) })
                                  }
                                  className={checkbox}
                                />
                                <span>
                                  <span className="font-bold">{target.number}</span> · {target.customerName} · {target.short} ც.
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-4 border-t border-line pt-4">
            {fillable.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-fog px-4 py-3">
                <p className="text-sm">
                  ღია შეკვეთებს აკლია <span className="font-bold tabular-nums">{fillable.reduce((sum, line) => sum + line.quantity, 0)} ცალი</span> ({fillable.length} ფერი),
                  რომელიც ამ შესყიდვაში ჯერ არ არის.
                </p>
                <Button look="outline" size="sm" onClick={() => setLines((before) => [...before, ...linesForOrders(before)])}>
                  <ClipboardList aria-hidden className="size-4" />
                  შეავსე ღია შეკვეთებიდან
                </Button>
              </div>
            )}
            <label className="relative block">
              <span className="mb-1.5 block text-sm font-bold">პროდუქტის დამატება</span>
              <Search aria-hidden className="pointer-events-none absolute bottom-3.5 left-4 size-5 text-steel" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                // Enter in the search must not send the whole form.
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                placeholder="სახელი, ფერი ან კოდი — მაგ. „freesip 24 denim“"
                enterKeyHint="search"
                className={cn(inputClass, "pl-12")}
              />
            </label>
            {words.length > 0 &&
              (matches.length === 0 ? (
                <p className="mt-3 text-sm text-slate">ვერაფერი მოიძებნა. პროდუქტი ჯერ კატალოგში უნდა იყოს („პროდუქტები“).</p>
              ) : (
                <>
                  <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                    {matches.slice(0, SHOWN).map(({ item }) => {
                      const lacking = (waitingFor.get(item.variantId) ?? []).reduce((sum, line) => sum + line.short, 0);
                      return (
                        <li key={`${item.handle}:${item.variantId}`}>
                          <button
                            type="button"
                            onClick={() => add(item)}
                            className={cn("flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-mist", focusRing)}
                          >
                            <Thumb path={item.image} size={40} />
                            <span className="min-w-0 flex-1">
                              <span className="font-bold">{item.title}</span>
                              {item.label && <span className="text-slate"> · {item.label}</span>}
                              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
                                {item.sku}
                                {lacking > 0 && <Badge tone="bg-amber-100 text-amber-900">შეკვეთებს აკლია {lacking}</Badge>}
                                {item.free > 0 && <Badge tone="bg-emerald-100 text-emerald-900">მარაგშია {item.free}</Badge>}
                              </span>
                            </span>
                            <span className="shrink-0 font-bold tabular-nums">{item.usd === null ? "—" : formatUsd(item.usd)}</span>
                            <Plus aria-hidden className="size-5 shrink-0 text-steel" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {matches.length > SHOWN && (
                    <p className="mt-2 text-xs text-slate">
                      ნაჩვენებია {SHOWN} შედეგი {matches.length}-დან — დააზუსტე ძიება.
                    </p>
                  )}
                </>
              ))}
          </div>
        </Panel>

        <Panel title="ჩამოტანის ხარჯები" note="ნაწილდება ცალებზე და ემატება თვითღირებულებას">
          {costs.length === 0 ? (
            <p className="text-sm text-slate">ხარჯი ჯერ არ არის დამატებული. თუ ჯერ არ იცი (მაგ. საბაჟო), შეგიძლია მოგვიანებით ჩაამატო — თვითღირებულება და უკვე გაყიდულის მოგება თავისით გასწორდება.</p>
          ) : (
            <ul className="space-y-3">
              {costs.map((cost) => (
                <li key={cost.id} className="rounded-xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-w-36 flex-1">
                      <span className="sr-only">ხარჯის სახეობა</span>
                      <select value={cost.kind} onChange={(event) => changeCost(cost.id, { kind: event.target.value as CostKind })} className={inputSmallClass}>
                        {COST_KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {COST_LABELS[kind]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="w-28">
                      <span className="sr-only">თანხა</span>
                      <input
                        value={cost.amount}
                        onChange={(event) => changeCost(cost.id, { amount: event.target.value })}
                        inputMode="decimal"
                        placeholder="თანხა"
                        maxLength={10}
                        className={cn(inputSmallClass, "text-right tabular-nums")}
                      />
                    </label>
                    <label className="w-20">
                      <span className="sr-only">ვალუტა</span>
                      <select value={cost.currency} onChange={(event) => changeCost(cost.id, { currency: event.target.value as Currency })} className={inputSmallClass}>
                        {CURRENCIES.map((currency) => (
                          <option key={currency} value={currency}>
                            {currency === "GEL" ? "₾" : "$"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="button" aria-label="ხარჯის ამოღება" title="ამოღება" onClick={() => setCosts((before) => before.filter((other) => other.id !== cost.id))} className={iconButton}>
                      <X aria-hidden className="size-5" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-xs text-slate">
                      გადანაწილება
                      {/* The width is the wrapper's: the field has one of its own, and two would be a toss-up. */}
                      <span className="block w-40">
                        <select value={cost.basis} onChange={(event) => changeCost(cost.id, { basis: event.target.value as CostBasis })} className={inputSmallClass}>
                          {COST_BASES.map((basis) => (
                            <option key={basis} value={basis}>
                              {BASIS_LABELS[basis]}
                            </option>
                          ))}
                        </select>
                      </span>
                    </label>
                    {cost.kind === "other" && (
                      <label className="min-w-40 flex-1">
                        <span className="sr-only">რა ხარჯია</span>
                        <input
                          value={cost.label}
                          onChange={(event) => changeCost(cost.id, { label: event.target.value })}
                          placeholder="რა ხარჯია — მაგ. შეფუთვა"
                          maxLength={60}
                          className={inputSmallClass}
                        />
                      </label>
                    )}
                    {cost.currency === "USD" && (costGel.get(cost.id) ?? 0) > 0 && (
                      <span className="text-xs text-slate tabular-nums">= {formatMoney(costGel.get(cost.id) ?? 0)}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {COST_KINDS.map((kind) => (
              <Button
                key={kind}
                size="sm"
                onClick={() => setCosts((before) => [...before, { id: rowId(), kind, label: "", amount: "", currency: "GEL", basis: "value" }])}
              >
                <Plus aria-hidden className="size-4" />
                {COST_LABELS[kind]}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate">
            „ღირებულებით“ — ხარჯი ნაწილდება ფასის პროპორციულად (ასე ითვლება საბაჟო და დღგ; ტრანსპორტზეც ახლოსაა, რადგან იაფი აქსესუარი მსუბუქიცაა).
            „რაოდენობით“ — ყველა ცალზე თანაბრად: გამოიყენე, როცა ტვირთი მხოლოდ ბოთლებია.
          </p>
        </Panel>

        <Panel title="ჯამი">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Sum label="საქონელი" value={formatMoney(figures.goodsGel)} detail={formatUsd(figures.goodsUsd)} />
            <Sum label="ჩამოტანის ხარჯები" value={formatMoney(figures.costsGel)} detail={figures.goodsGel > 0 ? `საქონლის ${formatPercent((figures.costsGel / figures.goodsGel) * 100)}` : "—"} />
            <Sum label="სულ დაჯდა" value={formatMoney(figures.totalGel)} detail={`${figures.pieces} ცალი`} />
            <Sum label="საშუალოდ ცალზე" value={figures.pieces > 0 ? formatMoney(figures.totalGel / figures.pieces) : "—"} detail="სრული თვითღირებულება" />
          </dl>
        </Panel>

        <Panel title="შენიშვნა">
          <label>
            <span className="sr-only">შენიშვნა</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="მაგ. საიდან იყიდე, გზავნილის ნომერი."
              className={textareaClass}
            />
          </label>
        </Panel>

        {error && !removing && <ErrorNote>{error}</ErrorNote>}

        {/* The sums and the one button stay in sight while the form is scrolled. */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:-mx-8">
          <div className={cn(container, "flex flex-wrap items-center gap-x-4 gap-y-2")}>
            <p className="text-sm tabular-nums">
              სულ <span className="font-bold">{formatMoney(figures.totalGel)}</span>
              <span className="mx-2 text-line">|</span>
              {figures.pieces} ცალი
            </p>
            <div className="ml-auto flex items-center gap-2">
              {purchase && (
                <button
                  type="button"
                  disabled={busy}
                  aria-label="შესყიდვის წაშლა"
                  title="შესყიდვის წაშლა"
                  onClick={() => {
                    clearError();
                    setRemoving(true);
                  }}
                  className={iconButton}
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              )}
              <Link href="/admin/stock/purchases" prefetch={false} className={buttonClass("quiet")}>
                გაუქმება
              </Link>
              <Button type="submit" look="primary" disabled={busy}>
                {busy ? "ინახება…" : "შენახვა"}
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Outside the form: the dialog is a form of its own, and one form cannot hold another. */}
      {removing && purchase && (
        <ConfirmDialog
          title={`წავშალო შესყიდვა ${purchase.number}?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            if (!(await run(() => deletePurchase(purchase.id)))) return;
            setSaved(true);
            router.push("/admin/stock/purchases");
          }}
        >
          <p>შესყიდვა სამუდამოდ წაიშლება და მისი ცალები მარაგიდან გაქრება. წაშლა შეცდომით ჩაწერილისთვისაა.</p>
          {anyTaken && <p>ამ შესყიდვის ცალები უკვე შეკვეთებშია ან ზარალად არის ჩაწერილი — სანამ ასეა, წაშლა ვერ მოხერხდება.</p>}
        </ConfirmDialog>
      )}
    </>
  );
}

function Sum({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl bg-fog p-3">
      <dt className="text-xs text-slate">{label}</dt>
      <dd className="mt-0.5 text-lg leading-tight font-bold tabular-nums">{value}</dd>
      <dd className="mt-0.5 text-xs text-slate tabular-nums">{detail}</dd>
    </div>
  );
}
