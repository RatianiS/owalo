"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Boxes, ClipboardList, Minus, Plus, Search, Trash2, UserRound, X } from "lucide-react";
import { deletePurchase, savePurchase, usdRateFor } from "@/app/admin/stock/actions";
import { BASIS_LABELS, COST_LABELS, STATUS_LABELS, formatDay, formatMoney, formatPercent, formatRate, formatUsd, isDay } from "@/lib/admin/format";
import type { AdminPurchase, LotTake, PickerItem, PurchaseInput, UsdRate, WaitingLine } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import type { OrderStatus } from "@/lib/order-types";
import {
  COST_BASES,
  COST_KINDS,
  CURRENCIES,
  VAT_PERCENT,
  importVat,
  landedCosts,
  margin,
  settledCosts,
  type CostBasis,
  type CostKind,
  type Currency,
} from "@/lib/stock";
import { ConfirmDialog } from "./modal";
import { BuyerPanel, MoneyPanel, NotePanel, TermsPanel, amountOf, detailsInput, newOrderDetails, orderSums, roundMoney, typedNumber, type OrderDetails } from "./order-fields";
import { buttonClass, checkbox, container, focusRing, iconButton, inputClass, inputSmallClass, textLink } from "./styles";
import { Badge, Button, Empty, ErrorNote, Field, PageHeader, Panel, Thumb } from "./ui";
import { useAction } from "./use-action";

/** How many of the catalogue's variants a search shows at once. */
const SHOWN = 20;

/**
 * What a sale written down with its purchase can be: on its way, held up, or handed over already. It is not
 * cancelled before it is written.
 */
const ORDER_STATUSES: readonly OrderStatus[] = ["in_progress", "delayed", "sold"];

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
  /** For a purchase bought for a buyer: what one piece is sold for in lari, as typed… */
  sellGel: string;
  /** …and how many of the line's pieces are the buyer's. Null: all of them, however many the line comes to have. */
  sold: number | null;
};

/** A cost of bringing the purchase over, as the form holds it. `auto`: VAT that the form works out by the rule. */
type Cost = { id: string; kind: CostKind; label: string; amount: string; currency: Currency; basis: CostBasis; auto: boolean };

let made = 0;
/** A name for a row made on the screen; it never reaches the server. */
const rowId = () => `row-${(made += 1)}`;

/** The most pieces of one variant a sale can hold: what the order form itself allows. */
const MAX_SOLD = 999;

/** How many pieces of a line are the buyer's. */
const soldOf = (line: Line) => Math.min(line.sold ?? line.quantity, line.quantity, MAX_SOLD);

type PurchaseFormProps = {
  /** The purchase to change; null for a new one. */
  purchase: AdminPurchase | null;
  /** Everything a purchase can be made of: the catalogue's variants, with their prices of today. */
  items: PickerItem[];
  /** The lines of open orders that still lack pieces. */
  waiting: WaitingLine[];
  /** The rate of the purchase before this one. */
  lastRate: number | null;
  /** The dollar's official rate of today, for a new purchase. Null: not to be had — or, for a stored purchase, asked for by the form itself. */
  officialRate: UsdRate | null;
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
 * A new purchase says whose it is. The shop's own: its pieces are free stock. A buyer's: the fields of the
 * order form unfold, and saving writes the sale down among the orders as well — its pieces taken from this
 * very purchase, so that the order knows what it cost.
 *
 * A line can also say which orders that are already waiting its pieces are for: they are taken for those as
 * the purchase is saved. Whatever neither takes is the shop's free stock.
 */
export function PurchaseForm({ purchase, items, waiting, lastRate, officialRate, fill, today }: PurchaseFormProps) {
  const router = useRouter();
  const { pending, error, run, clearError } = useAction();
  const catalogue = useMemo(() => new Map(items.map((item) => [item.variantId, item])), [items]);
  const waitingFor = useMemo(() => {
    const byVariant = new Map<string, WaitingLine[]>();
    for (const line of waiting) byVariant.set(line.variantId, [...(byVariant.get(line.variantId) ?? []), line]);
    return byVariant;
  }, [waiting]);

  /**
   * A line for a variant of the catalogue, bought for the orders that wait for it. `sold`: how many of its
   * pieces a sale written down with the purchase gets — null for all of them.
   */
  const lineOf = (item: PickerItem, quantity: number, serve: string[], sold: number | null = null): Line => ({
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
    // What the catalogue sells it for today: the shop sells for that, or types what was agreed.
    sellGel: item.gel === null ? "" : String(item.gel),
    sold,
  });

  /**
   * One line for every variant the open orders lack, as many pieces as they lack, that the form does not have
   * yet. They are bought for orders that are written down already: a new sale gets none of them.
   */
  const linesForOrders = (have: Line[]): Line[] =>
    [...waitingFor].flatMap(([variantId, lines]) => {
      const item = catalogue.get(variantId);
      if (!item || have.some((line) => line.variantId === variantId)) return [];
      return lineOf(item, lines.reduce((sum, line) => sum + line.short, 0), lines.map((line) => line.key), 0);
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
          sellGel: "",
          sold: null,
        }))
      : fill
        ? linesForOrders([])
        : [],
  );
  const [costs, setCosts] = useState<Cost[]>(() =>
    (purchase?.costs ?? []).map((cost) => ({
      id: cost.id,
      kind: cost.kind,
      label: cost.label,
      amount: String(cost.amount),
      currency: cost.currency,
      basis: cost.basis,
      auto: cost.kind === "vat" && cost.auto === true,
    })),
  );
  const [purchasedAt, setPurchasedAt] = useState(purchase?.purchasedAt ?? today);
  const [arrived, setArrived] = useState(purchase ? purchase.arrivedAt !== null : true);
  const [arrivedAt, setArrivedAt] = useState(purchase?.arrivedAt ?? today);
  // A new purchase starts with the bank's rate of its day; where that is not to be had, with the rate of the purchase before.
  const [rate, setRate] = useState(purchase ? String(purchase.usdRate) : officialRate ? String(officialRate.rate) : lastRate ? String(lastRate) : "");
  const [note, setNote] = useState(purchase?.note ?? "");
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState(false);
  // Stays true while the list of purchases loads: the button must not save a second time meanwhile.
  const [saved, setSaved] = useState(false);

  // ── whose the purchase is: the shop's own, or a buyer's — and then the sale that is written down with it ──
  const [forOrder, setForOrder] = useState(false);
  const [details, setDetails] = useState<OrderDetails>(() => newOrderDetails(today));
  const patch = (change: Partial<OrderDetails>) => setDetails((before) => ({ ...before, ...change }));
  const selling = forOrder && !purchase;

  // ── the dollar's official rate on the day of the purchase ──
  // What the bank said about which day; the day stays "" until it was asked about one.
  const [official, setOfficial] = useState<{ day: string; rate: UsdRate | null }>({ day: purchase ? "" : today, rate: officialRate });
  // Whether the rate in the field was typed. One the form put there itself follows the day of the purchase.
  const rateTyped = useRef(Boolean(purchase));
  useEffect(() => {
    if (!isDay(purchasedAt) || official.day === purchasedAt) return;
    let late = false;
    const settle = (found: UsdRate | null) => {
      if (late) return;
      setOfficial({ day: purchasedAt, rate: found });
      if (found && !rateTyped.current) setRate(String(found.rate));
    };
    usdRateFor(purchasedAt).then(
      (result) => settle(result.ok ? (result.data ?? null) : null),
      () => settle(null),
    );
    // A day picked while this one was still on its way makes it late: its answer is dropped.
    return () => {
      late = true;
    };
  }, [purchasedAt, official.day]);
  const bank = official.day === purchasedAt ? official.rate : null;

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
  const priced = lines.map((line) => ({ quantity: line.quantity, unitUsd: amountOf(line.unitUsd) }));
  const typed = costs.map((cost) => ({ id: cost.id, kind: cost.kind, amount: amountOf(cost.amount), currency: cost.currency, basis: cost.basis, auto: cost.auto }));
  // What VAT comes to by the rule — shown under every VAT row, and counted where the row leaves it to the rule.
  const vat = importVat(priced, typed, usdRate);
  const counted = settledCosts(priced, typed, usdRate).filter((cost) => cost.amount > 0);
  const figures = landedCosts(priced, counted, usdRate);
  const costGel = new Map(counted.map((cost, index) => [cost.id, figures.costs[index]]));
  const fillable = linesForOrders(lines);

  // ── the sale, where the purchase is a buyer's ──
  const soldPieces = selling ? lines.reduce((sum, line) => sum + soldOf(line), 0) : 0;
  const itemsTotal = selling ? roundMoney(lines.reduce((sum, line) => sum + amountOf(line.sellGel) * soldOf(line), 0)) : 0;
  const sale = orderSums(itemsTotal, details);
  // What the buyer's pieces cost, at the full cost this very purchase gives them.
  const saleCost = roundMoney(lines.reduce((sum, line, index) => sum + soldOf(line) * figures.lines[index].unitCostGel, 0));
  const saleProfit = margin(sale.total, saleCost);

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
      costs: costs.map((cost) =>
        cost.auto
          ? { kind: cost.kind, label: cost.label, amount: vat.vatGel, currency: "GEL", basis: cost.basis, auto: true }
          : { kind: cost.kind, label: cost.label, amount: typedNumber(cost.amount), currency: cost.currency, basis: cost.basis },
      ),
      note,
      order: selling ? { ...detailsInput(details), items: lines.map((line, index) => ({ line: index, quantity: soldOf(line), gel: typedNumber(line.sellGel) })) } : null,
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

        {purchase ? (
          purchase.orders.length > 0 && (
            <Panel title="ვისთვის არის" note="შეკვეთები, რომლებსაც ამ შესყიდვის ცალები უჭირავს">
              <ul className="space-y-1.5 text-sm">
                {purchase.orders.map((order) => (
                  <li key={order.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link href={`/admin/orders/${order.id}`} prefetch={false} className={textLink}>
                      {order.number}
                    </Link>
                    <span>{order.customerName}</span>
                    <span className="text-slate tabular-nums">
                      · {order.pieces} ც. · {STATUS_LABELS[order.status]}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-slate">შეკვეთის ფასი, გადახდა და სტატუსი „შეკვეთებიდან“ იცვლება.</p>
            </Panel>
          )
        ) : (
          <Panel title="რისთვის არის ეს შესყიდვა">
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { value: false, icon: Boxes, label: "მარაგისთვის", text: "პირადი შესყიდვა: ცალები მარაგში მიდის და თავისუფალია." },
                { value: true, icon: UserRound, label: "შეკვეთისთვის", text: "მყიდველმა შეუკვეთა: შეავსებ შეკვეთის ველებს და ის „შეკვეთებშიც“ თავისით ჩაიწერება." },
              ].map(({ value, icon: Icon, label, text }) => (
                <label key={label} className="relative cursor-pointer">
                  <input type="radio" name="purpose" checked={forOrder === value} onChange={() => setForOrder(value)} className="peer sr-only" />
                  <span
                    className={cn(
                      "block h-full rounded-2xl border p-4 transition-colors",
                      "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                      // One look or the other, never both: two backgrounds on one element would be a toss-up.
                      forOrder === value ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:bg-mist",
                    )}
                  >
                    <span className="flex items-center gap-2 font-bold">
                      <Icon aria-hidden className="size-4" />
                      {label}
                    </span>
                    <span className={cn("mt-1 block text-sm", forOrder === value ? "text-white/80" : "text-slate")}>{text}</span>
                  </span>
                </label>
              ))}
            </div>
            {forOrder && waiting.length > 0 && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                „შეკვეთებში“ უკვე არის ღია შეკვეთა, რომელსაც ცალები აკლია. თუ ეს შესყიდვა მისთვისაა, ახალს ნუ ჩაწერ — ორჯერ გამოვა: აირჩიე
                „მარაგისთვის“ და პროდუქტის ქვეშ მონიშნე ის შეკვეთა (ან დააჭირე „შეავსე ღია შეკვეთებიდან“).
              </p>
            )}
          </Panel>
        )}

        <Panel title="თარიღი და კურსი">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="შესყიდვის თარიღი">
              <input type="date" value={purchasedAt} onChange={(event) => setPurchasedAt(event.target.value)} required className={inputClass} />
            </Field>
            <div>
              <Field label="დოლარის კურსი, ₾">
                <input
                  value={rate}
                  onChange={(event) => {
                    rateTyped.current = true;
                    setRate(event.target.value);
                  }}
                  inputMode="decimal"
                  required
                  placeholder="2.70"
                  maxLength={8}
                  className={cn(inputClass, "tabular-nums")}
                />
              </Field>
              {/* Beside the label rather than inside it: a press on the button must not land in the field. */}
              <p className="mt-1.5 text-sm text-slate">
                {!bank ? (
                  "რამდენ ლარად დაგიჯდა ერთი დოლარი — მაგ. 2.72."
                ) : Math.abs(usdRate - bank.rate) < 0.00005 ? (
                  <>
                    {bank.stale ? "ბანკთან კავშირი ვერ დამყარდა — ეს ბოლო ცნობილი ოფიციალური კურსია" : "ეროვნული ბანკის ოფიციალური კურსი ამ დღეს"} (დადგენილია{" "}
                    {formatDay(bank.setFor)}). თუ ბანკმა სხვა კურსით გადაგიცვალა, ჩაწერე ის.
                  </>
                ) : (
                  <>
                    {bank.stale ? "ბოლო ცნობილი ოფიციალური კურსი" : "ეროვნული ბანკის კურსი ამ დღეს"}:{" "}
                    <span className="font-bold text-ink tabular-nums">{formatRate(bank.rate)}</span> ·{" "}
                    <button
                      type="button"
                      onClick={() => {
                        // Put there by the form again: from now on it follows the day of the purchase once more.
                        rateTyped.current = false;
                        setRate(String(bank.rate));
                      }}
                      className={cn(textLink, "cursor-pointer")}
                    >
                      ჩაწერა
                    </button>
                  </>
                )}
              </p>
            </div>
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

        <Panel title="რა შეიძინე" note={lines.length > 0 ? `${figures.pieces} ცალი${selling ? ` · შეკვეთაში ${soldPieces}` : ""}` : undefined}>
          {lines.length === 0 ? (
            <Empty>ჯერ არაფერია არჩეული. მოძებნე პროდუქტი ქვემოთ და დააჭირე დასამატებლად.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {lines.map((line, index) => {
                const figure = figures.lines[index];
                const buyers = selling ? soldOf(line) : 0;
                // What a piece sells for: what the form was told for the buyer's pieces, else the catalogue's price of today.
                const sellGel = buyers > 0 ? amountOf(line.sellGel) || null : (catalogue.get(line.variantId)?.gel ?? null);
                const earned = sellGel !== null && usdRate > 0 ? margin(sellGel, figure.unitCostGel) : null;
                const targets = waitingFor.get(line.variantId) ?? [];
                // Of what the new sale leaves: what the ticked waiting orders take, and what then stays free.
                const promised = Math.min(line.quantity - buyers, targets.reduce((sum, target) => (line.serve.includes(target.key) ? sum + target.short : sum), 0));
                const spare = line.quantity - buyers - promised;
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
                        <Stepper
                          label={`${line.title}: რაოდენობა`}
                          value={line.quantity}
                          min={Math.max(1, line.taken)}
                          max={9999}
                          onChange={(quantity) => change(line.id, { quantity })}
                        />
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

                    {/* For a buyer's purchase: how many of the line's pieces are the buyer's, and for how much each. */}
                    {selling && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-fog px-3 py-2 sm:ml-[60px]">
                        <span className="text-xs font-bold">შეკვეთაში</span>
                        <Stepper
                          label={`${line.title}: რამდენი ცალია შეკვეთაში`}
                          value={buyers}
                          min={0}
                          max={Math.min(line.quantity, MAX_SOLD)}
                          // All of them again: the line goes back to following its own quantity.
                          onChange={(sold) => change(line.id, { sold: sold >= line.quantity ? null : sold })}
                        />
                        <span aria-hidden className="text-xs text-slate">
                          ც. ×
                        </span>
                        <label className="relative block w-28">
                          <span className="sr-only">{line.title}: ერთი ცალის გასაყიდი ფასი ლარში</span>
                          <input
                            value={line.sellGel}
                            onChange={(event) => change(line.id, { sellGel: event.target.value })}
                            inputMode="decimal"
                            maxLength={9}
                            disabled={buyers === 0}
                            className={cn(inputSmallClass, "pr-8 text-right tabular-nums")}
                          />
                          <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-slate">
                            ₾
                          </span>
                        </label>
                        <span className="text-xs text-slate tabular-nums">
                          {[
                            buyers > 0 ? `= ${formatMoney(roundMoney(amountOf(line.sellGel) * buyers))}` : "ახალ შეკვეთაში არ შედის",
                            promised > 0 && `${promised} ც. უკვე ჩაწერილ შეკვეთას მიაქვს`,
                            buyers > 0 && spare > 0 && `${spare} ც. მარაგში რჩება`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                    )}

                    {/* What a piece comes to, and what is left when it is sold. */}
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
                        <legend className="mb-1 text-xs font-bold">
                          {selling ? "ამ ფერს უკვე ჩაწერილი შეკვეთაც ელოდება — რაც ახალ შეკვეთას არ მიაქვს, ჯერ მას მიებას:" : "ამ ფერს ელოდება შეკვეთა — ცალები ჯერ მას მიებას:"}
                        </legend>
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
                      <select
                        value={cost.kind}
                        // VAT that is picked is worked out by the rule until its amount is typed instead.
                        onChange={(event) => changeCost(cost.id, { kind: event.target.value as CostKind, auto: event.target.value === "vat" })}
                        className={inputSmallClass}
                      >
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
                        // Left to the rule, the field only shows what the rule gives.
                        value={cost.auto ? (vat.vatGel > 0 ? String(vat.vatGel) : "") : cost.amount}
                        onChange={(event) => changeCost(cost.id, { amount: event.target.value })}
                        disabled={cost.auto}
                        inputMode="decimal"
                        placeholder="თანხა"
                        maxLength={10}
                        className={cn(inputSmallClass, "text-right tabular-nums")}
                      />
                    </label>
                    <label className="w-20">
                      <span className="sr-only">ვალუტა</span>
                      <select
                        value={cost.auto ? "GEL" : cost.currency}
                        onChange={(event) => changeCost(cost.id, { currency: event.target.value as Currency })}
                        disabled={cost.auto}
                        className={inputSmallClass}
                      >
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
                    {!cost.auto && cost.currency === "USD" && (costGel.get(cost.id) ?? 0) > 0 && (
                      <span className="text-xs text-slate tabular-nums">= {formatMoney(costGel.get(cost.id) ?? 0)}</span>
                    )}
                  </div>

                  {/* VAT is the one cost with a rule to it: the row says what the rule gives, and whether it is left to it. */}
                  {cost.kind === "vat" && (
                    <div className="mt-2 rounded-xl bg-fog px-3 py-2">
                      <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-bold">
                        <input
                          type="checkbox"
                          checked={cost.auto}
                          // Taken off the rule, the field starts with what the rule gave: the hand only corrects it.
                          onChange={(event) =>
                            changeCost(cost.id, event.target.checked ? { auto: true } : { auto: false, amount: vat.vatGel > 0 ? String(vat.vatGel) : "", currency: "GEL" })
                          }
                          className={checkbox}
                        />
                        დაითვალოს თავისით — {VAT_PERCENT}%
                      </label>
                      <p className="mt-1 text-xs text-slate tabular-nums">
                        {vat.goodsGel > 0 ? (
                          <>
                            {VAT_PERCENT}% × (საქონელი {formatMoney(vat.goodsGel)} + ტრანსპორტირება {formatMoney(vat.transportGel)} + საბაჟო {formatMoney(vat.customsGel)}) ={" "}
                            <span className="font-bold text-ink">{formatMoney(vat.vatGel)}</span>
                            {!cost.auto && " — წესით ამდენი გამოდის."}
                          </>
                        ) : (
                          "დასათვლელად ჩაწერე პროდუქტები, მათი ფასი დოლარში და კურსი."
                        )}
                      </p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {COST_KINDS.map((kind) => (
              <Button
                key={kind}
                size="sm"
                onClick={() => setCosts((before) => [...before, { id: rowId(), kind, label: "", amount: "", currency: "GEL", basis: "value", auto: kind === "vat" }])}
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
          <p className="mt-2 text-sm text-slate">
            დღგ საქართველოში {VAT_PERCENT}%-ია. იმპორტზე ის ერიცხება საქონლის ღირებულებას ტრანსპორტირებასთან ერთად და საბაჟო გადასახადს; დეკლარაციის
            საფასური და სხვა ხარჯი ბაზაში არ შედის. თუ დეკლარაციაზე სხვა თანხა გიწერია, მოხსენი „დაითვალოს თავისით“ და ჩაწერე ის.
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

        <NotePanel title={selling ? "შესყიდვის შენიშვნა" : "შენიშვნა"} value={note} onChange={setNote} rows={2} placeholder="მაგ. საიდან იყიდე, გზავნილის ნომერი." />

        {/* The sale the purchase was made for: the very blocks the order form is made of. */}
        {selling && (
          <>
            <div className="pt-2">
              <h2 className="text-xl font-bold">შეკვეთა</h2>
              <p className="mt-1 text-sm text-slate">
                შენახვისას ჩაიწერება „შეკვეთებში“, ახალი ნომრით, და ცალებს ამ შესყიდვიდან აიღებს. პროდუქტები და ფასები ზემოთ, თითოეულ სტრიქონზეა:
                „შეკვეთაში“.
              </p>
            </div>

            <BuyerPanel details={details} onChange={patch} />

            <MoneyPanel details={details} onChange={patch} itemsTotal={itemsTotal}>
              {soldPieces === 0 ? (
                <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                  შეკვეთაში ჯერ არცერთი ცალი არ არის. ზემოთ, პროდუქტის სტრიქონზე, მიუთითე, რამდენი ცალია შეკვეთაში.
                </p>
              ) : (
                usdRate > 0 && (
                  <p className="mt-4 rounded-xl bg-fog px-4 py-3 text-sm text-slate">
                    შეკვეთაში {soldPieces} ცალი · თვითღირებულება <span className="font-bold text-ink tabular-nums">{formatMoney(saleCost)}</span> · მოგება{" "}
                    <span className={cn("font-bold tabular-nums", saleProfit.profitGel < 0 ? "text-crimson" : "text-emerald-800")}>
                      {formatMoney(saleProfit.profitGel)}
                      {saleProfit.percent !== null && ` (${formatPercent(saleProfit.percent)})`}
                    </span>
                  </p>
                )
              )}
            </MoneyPanel>

            <TermsPanel details={details} onChange={patch} statuses={ORDER_STATUSES} today={today} />

            <NotePanel title="შეკვეთის შენიშვნა" value={details.note} onChange={(value) => patch({ note: value })} placeholder="რაც უნდა გახსოვდეს ამ გაყიდვაზე — მაგ. სად და როდის გადასცემ." />
          </>
        )}

        {error && !removing && <ErrorNote>{error}</ErrorNote>}

        {/* The sums and the one button stay in sight while the form is scrolled. */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:-mx-8">
          <div className={cn(container, "flex flex-wrap items-center gap-x-4 gap-y-2")}>
            <p className="text-sm tabular-nums">
              სულ <span className="font-bold">{formatMoney(figures.totalGel)}</span>
              <span className="mx-2 text-line">|</span>
              {figures.pieces} ცალი
              {selling && (
                <>
                  <span className="mx-2 text-line">|</span>
                  შეკვეთა <span className="font-bold">{formatMoney(sale.total)}</span>
                </>
              )}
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
              <Button type="submit" look="primary" disabled={busy || (selling && soldPieces === 0)}>
                {busy ? "ინახება…" : selling ? "შენახვა შეკვეთით" : "შენახვა"}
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

type StepperProps = {
  /** What the count is of, for a screen reader. */
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/** A count with a button to either side of it. */
function Stepper({ label, value, min, max, onChange }: StepperProps) {
  const button = cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing);
  return (
    <div role="group" aria-label={label} className="inline-flex h-10 items-center rounded-full border border-line bg-white">
      <button type="button" aria-label="ნაკლები" disabled={value <= min} onClick={() => onChange(value - 1)} className={button}>
        <Minus aria-hidden className="size-4" />
      </button>
      <output className="min-w-6 text-center text-sm font-bold tabular-nums">{value}</output>
      <button type="button" aria-label="მეტი" disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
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
