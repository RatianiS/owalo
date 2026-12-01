"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Boxes, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { deleteOrder, saveOrder } from "@/app/admin/orders/actions";
import { MANUAL_STATUSES, formatMoney } from "@/lib/admin/format";
import type { AdminOrder, OrderInput, PickerItem } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import type { OrderStatus } from "@/lib/order-types";
import { ConfirmDialog } from "./modal";
import { BuyerPanel, MoneyPanel, NotePanel, TermsPanel, amountOf, detailsInput, newOrderDetails, orderSums, roundMoney, typedNumber, type OrderDetails } from "./order-fields";
import { buttonClass, container, focusRing, iconButton, inputClass, inputSmallClass } from "./styles";
import { Badge, Button, Empty, ErrorNote, PageHeader, Panel, Thumb } from "./ui";
import { useAction } from "./use-action";

/** How many of the catalogue's variants a search shows at once: enough to pick from, few enough for a phone. */
const SHOWN = 20;

/** A line of the sale as the form holds it. */
type Line = {
  /** Names the line on the screen. */
  id: string;
  /** For a line the order has already: its key there. Such a line keeps what it recorded of the product. */
  key?: string;
  /** For a line added now: the variant to copy from the catalogue. */
  handle?: string;
  /** The variant it sells — what the shop's stock is counted by. Null for a line stored before lines kept it. */
  variantId: string | null;
  title: string;
  label: string;
  sku: string;
  image: string;
  /** The price of one piece, as typed. */
  gel: string;
  quantity: number;
  /** Take its pieces from the shop's stock, as far as there are any. */
  stock: boolean;
  /** Pieces it holds of the stock as the order is stored: to this line they are free. */
  held: number;
};

type OrderFormProps = {
  /** The order to change; null for a new sale. */
  order: AdminOrder | null;
  /** Everything a sale can be made of, each with how many pieces the shop has free. */
  items: PickerItem[];
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
};

/**
 * The page a sale is written down on: what was sold — one product or several, each with its price —, to
 * whom, what the delivery costs the buyer, how much is paid, when the goods are due, a note and the status.
 * What is still owed is worked out as the fields change. Everything beside the products is asked by the
 * blocks of `order-fields.tsx`, which the purchase form shares.
 *
 * A line can take its pieces from the shop's own stock: its mark says how many the shop has and how many of
 * them the line takes. What it takes is no longer free for another order; a cancelled order gives it back.
 */
export function OrderForm({ order, items, today }: OrderFormProps) {
  const router = useRouter();
  const { pending, error, run, clearError } = useAction();
  const [lines, setLines] = useState<Line[]>(() =>
    (order?.items ?? []).map((item) => ({
      id: item.key,
      key: item.key,
      variantId: item.variantId,
      title: item.title,
      label: item.label,
      sku: item.sku,
      image: item.image,
      gel: String(item.gel),
      quantity: item.quantity,
      stock: item.fromStock > 0,
      held: item.fromStock,
    })),
  );
  const [details, setDetails] = useState<OrderDetails>(() =>
    order
      ? {
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          delivery: order.deliveryGel > 0 ? String(order.deliveryGel) : "",
          paid: String(order.paidGel),
          status: order.status,
          orderedAt: order.orderedAt,
          expectedAt: order.expectedAt ?? "",
          completedAt: order.completedAt ?? today,
          note: order.note,
        }
      : newOrderDetails(today),
  );
  const patch = (change: Partial<OrderDetails>) => setDetails((before) => ({ ...before, ...change }));
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState(false);
  // Stays true while the list of orders loads: the button must not save a second time meanwhile.
  const [saved, setSaved] = useState(false);

  // ── the catalogue to pick from ──
  const searchable = useMemo(
    () => items.map((item) => ({ item, text: `${item.title} ${item.label} ${item.sku}`.toLowerCase().replace(/[®™'’]/g, "") })),
    [items],
  );
  const words = query.toLowerCase().replace(/[®™'’]/g, "").split(/\s+/).filter(Boolean);
  const matches = words.length > 0 ? searchable.filter(({ text }) => words.every((word) => text.includes(word))) : [];

  // ── the shop's stock: what is free of each variant, and what the line itself holds on top ──
  const shelf = useMemo(() => new Map(items.map((item) => [item.variantId, item])), [items]);
  const reach = (line: Line) => {
    const have = line.variantId ? shelf.get(line.variantId) : undefined;
    return { onShelf: have?.free ?? 0, coming: have?.coming ?? 0, all: (have?.free ?? 0) + (have?.coming ?? 0) + line.held };
  };
  const cancelled = details.status === "cancelled";

  const add = (item: PickerItem) => {
    setLines((before) => {
      // The same variant picked twice is one line with one piece more.
      const same = before.find((line) => line.handle === item.handle && line.variantId === item.variantId);
      if (same) return before.map((line) => (line === same ? { ...line, quantity: Math.min(999, line.quantity + 1) } : line));
      return [
        ...before,
        {
          id: `${item.handle}:${item.variantId}`,
          handle: item.handle,
          variantId: item.variantId,
          title: item.title,
          label: item.label,
          sku: item.sku,
          image: item.image,
          gel: item.gel === null ? "" : String(item.gel),
          quantity: 1,
          // What the shop has to hand is what it sells first.
          stock: item.free + item.coming > 0,
          held: 0,
        },
      ];
    });
  };
  const change = (id: string, patch: Partial<Line>) => setLines((before) => before.map((line) => (line.id === id ? { ...line, ...patch } : line)));

  // ── the sums ──
  const itemsTotal = roundMoney(lines.reduce((sum, line) => sum + amountOf(line.gel) * line.quantity, 0));
  const { total, remaining } = orderSums(itemsTotal, details);

  const submit = async () => {
    const input: OrderInput = {
      ...(order && { id: order.id }),
      ...detailsInput(details),
      items: lines.map((line) => ({
        ...(line.key ? { key: line.key } : { handle: line.handle, variantId: line.variantId ?? undefined }),
        quantity: line.quantity,
        gel: typedNumber(line.gel),
        stock: line.stock,
      })),
    };
    if (!(await run(() => saveOrder(input)))) return;
    setSaved(true);
    router.push("/admin/orders");
  };

  const statuses: OrderStatus[] = order?.status === "new" ? ["new", ...MANUAL_STATUSES] : [...MANUAL_STATUSES];
  const busy = pending || saved;

  return (
    <>
    <form
      className="mx-auto max-w-3xl space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Link href="/admin/orders" prefetch={false} className={cn("inline-flex items-center gap-1.5 rounded-sm text-sm hover:underline", focusRing)}>
        <ArrowLeft aria-hidden className="size-4" />
        შეკვეთები
      </Link>
      <PageHeader
        title={order ? `შეკვეთა ${order.number}` : "შეკვეთის ჩაწერა"}
        text={order?.source === "site" ? "საიტიდან მოსული შეკვეთა." : order ? undefined : "ჩაწერე გაყიდვა: რა, ვის, რამდენად და როდის ჩამოვა."}
      />

      <Panel title="პროდუქტები" note={lines.length > 0 ? `${lines.reduce((sum, line) => sum + line.quantity, 0)} ცალი` : undefined}>
        {lines.length === 0 ? (
          <Empty>ჯერ არაფერია არჩეული. მოძებნე პროდუქტი ქვემოთ და დააჭირე დასამატებლად.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map((line) => {
              const { onShelf, coming, all } = reach(line);
              const taking = line.stock && !cancelled ? Math.min(line.quantity, all) : 0;
              return (
                <li key={line.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0">
                  <Thumb path={line.image} size={48} />
                  <div className="min-w-40 flex-1 text-sm">
                    <p>
                      <span className="font-bold">{line.title}</span>
                      {line.label && <span className="text-slate"> · {line.label}</span>}
                      <span className="block text-xs text-slate">{line.sku}</span>
                    </p>
                    {line.variantId !== null && !cancelled && (
                      <StockMark
                        title={line.title}
                        taking={taking}
                        quantity={line.quantity}
                        reach={all}
                        // Said only where none of it stands on the shelf: all that is free is still on its way.
                        onItsWay={all > 0 && onShelf + line.held === 0 && coming > 0}
                        on={line.stock}
                        onToggle={() => change(line.id, { stock: !line.stock })}
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div role="group" aria-label={`${line.title}: რაოდენობა`} className="inline-flex h-10 items-center rounded-full border border-line bg-white">
                      <button
                        type="button"
                        aria-label="ნაკლები"
                        disabled={line.quantity <= 1}
                        onClick={() => change(line.id, { quantity: line.quantity - 1 })}
                        className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing)}
                      >
                        <Minus aria-hidden className="size-4" />
                      </button>
                      <output className="min-w-6 text-center text-sm font-bold tabular-nums">{line.quantity}</output>
                      <button
                        type="button"
                        aria-label="მეტი"
                        disabled={line.quantity >= 999}
                        onClick={() => change(line.id, { quantity: line.quantity + 1 })}
                        className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing)}
                      >
                        <Plus aria-hidden className="size-4" />
                      </button>
                    </div>
                    <label className="relative block w-28">
                      <span className="sr-only">{line.title}: ერთი ცალის ფასი ლარში</span>
                      <input
                        value={line.gel}
                        onChange={(event) => change(line.id, { gel: event.target.value })}
                        inputMode="decimal"
                        maxLength={9}
                        className={cn(inputSmallClass, "pr-8 text-right tabular-nums")}
                      />
                      <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-slate">
                        ₾
                      </span>
                    </label>
                    <button
                      type="button"
                      aria-label={`${line.title}: ამოღება`}
                      title="ამოღება"
                      onClick={() => setLines((before) => before.filter((other) => other.id !== line.id))}
                      className={iconButton}
                    >
                      <X aria-hidden className="size-5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 border-t border-line pt-4">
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
                  {matches.slice(0, SHOWN).map(({ item }) => (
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
                            {item.free > 0 && <Badge tone="bg-emerald-100 text-emerald-900">მარაგშია {item.free}</Badge>}
                            {item.coming > 0 && <Badge tone="bg-sky-100 text-sky-900">გზაშია {item.coming}</Badge>}
                            {item.hidden && <Badge tone="bg-haze text-slate">დამალული</Badge>}
                            {!item.available && <Badge tone="bg-haze text-slate">ამოწურულია</Badge>}
                          </span>
                        </span>
                        <span className="shrink-0 font-bold tabular-nums">{item.gel === null ? "—" : formatMoney(item.gel)}</span>
                        <Plus aria-hidden className="size-5 shrink-0 text-steel" />
                      </button>
                    </li>
                  ))}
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

      <BuyerPanel details={details} onChange={patch}>
        {order && (order.customerCity || order.customerAddress || order.customerNote) && (
          <dl className="mt-4 space-y-1 rounded-xl bg-fog p-3 text-sm">
            {(order.customerCity || order.customerAddress) && (
              <div>
                <dt className="inline font-bold">მისამართი: </dt>
                <dd className="inline">{[order.customerCity, order.customerAddress].filter(Boolean).join(", ")}</dd>
              </div>
            )}
            {order.customerNote && (
              <div>
                <dt className="inline font-bold">მყიდველის კომენტარი: </dt>
                <dd className="inline">{order.customerNote}</dd>
              </div>
            )}
          </dl>
        )}
      </BuyerPanel>

      <MoneyPanel details={details} onChange={patch} itemsTotal={itemsTotal}>
        {/* What the order cost the shop, as it was when the page was opened: it follows the stock the lines hold. */}
        {order && order.fromStock > 0 && (
          <p className="mt-4 rounded-xl bg-fog px-4 py-3 text-sm text-slate">
            მარაგიდან {order.fromStock} / {order.totalItems} ცალი · თვითღირებულება{" "}
            <span className="font-bold text-ink tabular-nums">{formatMoney(order.costGel)}</span>
            {order.profitGel !== null && (
              <>
                {" "}
                · მოგება <span className={cn("font-bold tabular-nums", order.profitGel < 0 ? "text-crimson" : "text-ink")}>{formatMoney(order.profitGel)}</span>
              </>
            )}
          </p>
        )}
      </MoneyPanel>

      <TermsPanel details={details} onChange={patch} statuses={statuses} today={today}>
        {cancelled && lines.some((line) => line.held > 0) && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            გაუქმებისას მარაგიდან აღებული ცალები მარაგში ბრუნდება. თუ ბოთლი რეალურად არ დაბრუნებულა ან დაზიანდა, ჩაწერე ის ზარალად
            („ფინანსები“ → „ხარჯები“).
          </p>
        )}
      </TermsPanel>

      <NotePanel title="შენიშვნა" value={details.note} onChange={(note) => patch({ note })} placeholder="რაც უნდა გახსოვდეს ამ გაყიდვაზე — მაგ. სად და როდის გადასცემ." />

      {error && !removing && <ErrorNote>{error}</ErrorNote>}

      {/* The sums and the one button stay in sight while the form is scrolled. */}
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:-mx-8">
        <div className={cn(container, "flex flex-wrap items-center gap-x-4 gap-y-2")}>
          <p className="text-sm tabular-nums">
            ჯამი <span className="font-bold">{formatMoney(total)}</span>
            <span className="mx-2 text-line">|</span>
            დარჩა <span className={cn("font-bold", remaining > 0 && "text-crimson")}>{formatMoney(remaining)}</span>
          </p>
          <div className="ml-auto flex items-center gap-2">
            {order && (
              <button
                type="button"
                disabled={busy}
                aria-label="შეკვეთის წაშლა"
                title="შეკვეთის წაშლა"
                onClick={() => {
                  clearError();
                  setRemoving(true);
                }}
                className={iconButton}
              >
                <Trash2 aria-hidden className="size-5" />
              </button>
            )}
            <Link href="/admin/orders" prefetch={false} className={buttonClass("quiet")}>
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
      {removing && order && (
        <ConfirmDialog
          title={`წავშალო შეკვეთა ${order.number}?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            if (!(await run(() => deleteOrder(order.id)))) return;
            setSaved(true);
            router.push("/admin/orders");
          }}
        >
          <p>შეკვეთა სამუდამოდ წაიშლება და ანალიტიკაში აღარ ჩაითვლება. თუ გაყიდვა ჩაიშალა, ჯობს სტატუსი „გაუქმდა“ დააყენო.</p>
          {order.fromStock > 0 && <p>მარაგიდან აღებული {order.fromStock} ცალი მარაგში დაბრუნდება.</p>}
        </ConfirmDialog>
      )}
    </>
  );
}

type StockMarkProps = {
  title: string;
  /** How many pieces the line takes from the stock as things stand, of how many it sells. */
  taking: number;
  quantity: number;
  /** How many pieces the line could take: what is free, and what it holds already. */
  reach: number;
  onItsWay: boolean;
  on: boolean;
  onToggle: () => void;
};

/**
 * A line's tie to the shop's stock, as one mark under its name: pressed, the line takes its pieces from the
 * stock, as far as there are any — and says how many that is; not pressed, it says what the shop has. Where
 * the shop has none of the variant, the mark only says that the pieces are still to be bought.
 */
function StockMark({ title, taking, quantity, reach, onItsWay, on, onToggle }: StockMarkProps) {
  if (reach === 0) return <p className="mt-1.5 text-xs text-slate">მარაგში არ არის — შესაძენია</p>;
  const short = quantity - taking;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${title}: მარაგიდან აღება`}
      onClick={onToggle}
      className={cn(
        "mt-1.5 inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors",
        on ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200" : "bg-haze text-ink hover:bg-line",
        focusRing,
      )}
    >
      <Boxes aria-hidden className="size-3.5" />
      {on ? (
        <>
          მარაგიდან {taking} / {quantity}
          {short > 0 && <span className="font-normal">· {short} შესაძენია</span>}
        </>
      ) : (
        <>
          {onItsWay ? "გზაშია" : "მარაგშია"} {reach} — აღება
        </>
      )}
      {on && onItsWay && <span className="font-normal">· გზაშია</span>}
    </button>
  );
}
