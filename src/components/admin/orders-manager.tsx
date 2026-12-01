"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Globe, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import { deleteOrder, moveOrder } from "@/app/admin/orders/actions";
import { MANUAL_STATUSES, STATUS_LABELS, formatDay, formatMoney } from "@/lib/admin/format";
import type { AdminOrder } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-types";
import { ConfirmDialog } from "./modal";
import { Arrival, StatusBadge } from "./order-parts";
import { buttonClass, card, focusRing, iconButton, inputClass, textLink } from "./styles";
import { Badge, Empty, ErrorNote, PageHeader, Thumb } from "./ui";
import { useAction } from "./use-action";

type OrdersManagerProps = {
  /** The newest orders, newest first. */
  orders: AdminOrder[];
  /** How many orders there are in all — more than `orders` holds when the list was cut short. */
  total: number;
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
};

/** What a search finds an order by: its number, the buyer, the phone, the products and their codes. */
const searchText = (order: AdminOrder) =>
  [order.number, order.customerName, order.customerPhone, order.note, ...order.items.flatMap((item) => [item.title, item.label, item.sku])]
    .join(" ")
    .toLowerCase();

/** The orders screen: every sale as a card — to find, to move to another status, to open and to delete. */
export function OrdersManager({ orders, total, today }: OrdersManagerProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [removing, setRemoving] = useState<AdminOrder | null>(null);
  // An order that holds pieces of the stock and is about to be cancelled: it is asked about first.
  const [cancelling, setCancelling] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { pending, error, run, clearError } = useAction();

  const counts = useMemo(() => {
    const byStatus = new Map<OrderStatus, number>();
    for (const order of orders) byStatus.set(order.status, (byStatus.get(order.status) ?? 0) + 1);
    return byStatus;
  }, [orders]);
  const texts = useMemo(() => new Map(orders.map((order) => [order.id, searchText(order)])), [orders]);

  // A status whose last order has moved on falls back to all of them.
  const active = status !== "all" && counts.has(status) ? status : "all";
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = orders.filter(
    (order) => (active === "all" || order.status === active) && words.every((word) => texts.get(order.id)?.includes(word)),
  );

  const act = async (id: string, action: () => ReturnType<typeof moveOrder>) => {
    setBusy(id);
    const done = await run(action);
    setBusy(null);
    return done !== null;
  };

  return (
    <div className="space-y-5">
      <PageHeader title="შეკვეთები" text="აქ იწერება ყოველი გაყიდვა: ვინ იყიდა, რა, რამდენი გადაიხადა და როდის ჩამოვა.">
        <Link href="/admin/orders/new" prefetch={false} className={buttonClass("primary")}>
          <Plus aria-hidden className="size-4" />
          შეკვეთის ჩაწერა
        </Link>
      </PageHeader>

      {orders.length > 0 && (
        <div className="space-y-3">
          <label className="relative block">
            <span className="sr-only">ძიება შეკვეთებში</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="მოძებნე სახელით, ტელეფონით, ნომრით ან პროდუქტით"
              enterKeyHint="search"
              className={cn(inputClass, "pl-12")}
            />
          </label>

          <div role="group" aria-label="სტატუსი" className="flex flex-wrap gap-2">
            {(["all", ...ORDER_STATUSES.filter((entry) => counts.has(entry))] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={entry === active}
                onClick={() => setStatus(entry)}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm whitespace-nowrap transition-colors",
                  entry === active ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
                  focusRing,
                )}
              >
                {entry === "all" ? "ყველა" : STATUS_LABELS[entry]}
                <span className={cn("tabular-nums", entry === active ? "text-white/70" : "text-slate")}>
                  {entry === "all" ? orders.length : counts.get(entry)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && !removing && !cancelling && <ErrorNote>{error}</ErrorNote>}

      {orders.length === 0 ? (
        <Empty>ჯერ არცერთი შეკვეთა არ არის. პირველი გაყიდვის ჩასაწერად დააჭირე „შეკვეთის ჩაწერა“.</Empty>
      ) : found.length === 0 ? (
        <Empty>ამ პირობებით ვერაფერი მოიძებნა.</Empty>
      ) : (
        <ul className="space-y-3">
          {found.map((order) => (
            <li key={order.id} className={cn(card, "p-4 sm:p-5", pending && busy === order.id && "opacity-60")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="font-bold tabular-nums">{order.number}</p>
                <StatusBadge status={order.status} />
                {order.source === "site" && (
                  <Badge tone="bg-mist text-ink">
                    <Globe aria-hidden className="size-3.5" />
                    საიტიდან
                  </Badge>
                )}
                <p className="ml-auto text-sm text-slate">{formatDay(order.orderedAt)}</p>
              </div>

              <p className="mt-3 text-lg leading-snug font-bold text-pretty">
                {order.customerName}
                {order.customerPhone && <span className="ml-2 text-sm font-normal text-slate">{order.customerPhone}</span>}
              </p>
              {(order.customerCity || order.customerAddress) && (
                <p className="text-sm text-slate">{[order.customerCity, order.customerAddress].filter(Boolean).join(", ")}</p>
              )}

              <ul className="mt-3 space-y-2">
                {order.items.map((item) => (
                  <li key={item.key} className="flex items-center gap-3 text-sm">
                    <Thumb path={item.image} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="font-bold">{item.title}</span>
                      {item.label && <span className="text-slate"> · {item.label}</span>}
                      <span className="block text-xs text-slate">
                        {item.sku}
                        {item.fromStock > 0 && order.status !== "cancelled" && (
                          <>
                            {" "}
                            · მარაგიდან {item.fromStock === item.quantity ? "" : `${item.fromStock} / ${item.quantity}`}
                          </>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      {item.quantity} × {formatMoney(item.gel)}
                    </span>
                  </li>
                ))}
                {order.deliveryGel > 0 && (
                  <li className="flex items-center gap-3 text-sm">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-fog text-slate">
                      <Truck className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-bold">მიტანა</span>
                    <span className="shrink-0 text-right tabular-nums">{formatMoney(order.deliveryGel)}</span>
                  </li>
                )}
              </ul>

              <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-fog p-3 text-center">
                <Sum label="ჯამი" value={formatMoney(order.totalGel)} />
                <Sum label="გადაიხადა" value={formatMoney(order.paidGel)} />
                <Sum
                  label="დარჩა"
                  value={formatMoney(order.remainingGel)}
                  // What is owed stands out while the order counts; a cancelled one owes nothing that matters.
                  tone={order.remainingGel > 0 && order.status !== "cancelled" ? "text-crimson" : undefined}
                />
              </dl>

              {/* What the pieces taken from the stock cost — and, once every piece has a cost, what the sale leaves. */}
              {order.fromStock > 0 && order.status !== "cancelled" && (
                <p className="mt-2 text-xs text-slate tabular-nums">
                  თვითღირებულება {formatMoney(order.costGel)}
                  {order.fromStock < order.totalItems && ` (${order.fromStock} / ${order.totalItems} ცალზე)`}
                  {order.profitGel !== null && (
                    <>
                      {" "}
                      · მოგება <span className={cn("font-bold", order.profitGel < 0 ? "text-crimson" : "text-ink")}>{formatMoney(order.profitGel)}</span>
                    </>
                  )}
                </p>
              )}

              {(order.note || order.customerNote) && (
                <p className="mt-3 text-sm whitespace-pre-line text-slate">
                  {[order.customerNote && `მყიდველის კომენტარი: ${order.customerNote}`, order.note].filter(Boolean).join("\n")}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-3">
                <Arrival order={order} today={today} />
                <div className="ml-auto flex items-center gap-1">
                  <label className="mr-1">
                    <span className="sr-only">{order.number}: სტატუსის შეცვლა</span>
                    <select
                      value={order.status}
                      disabled={pending}
                      onChange={(event) => {
                        const next = event.target.value as OrderStatus;
                        if (next === "cancelled" && order.fromStock > 0) {
                          clearError();
                          setCancelling(order);
                        } else void act(order.id, () => moveOrder(order.id, next));
                      }}
                      className={cn("h-10 cursor-pointer rounded-full border border-line bg-white pr-2 pl-3 text-sm font-bold text-ink", focusRing)}
                    >
                      {/* "new" is where an order from the site starts: it is shown while it holds, and never offered. */}
                      {order.status === "new" && <option value="new">{STATUS_LABELS.new}</option>}
                      {MANUAL_STATUSES.map((entry) => (
                        <option key={entry} value={entry}>
                          {STATUS_LABELS[entry]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    prefetch={false}
                    aria-label={`${order.number}: რედაქტირება`}
                    title="რედაქტირება"
                    className={iconButton}
                  >
                    <Pencil aria-hidden className="size-5" />
                  </Link>
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={`${order.number}: წაშლა`}
                    title="წაშლა"
                    onClick={() => {
                      clearError();
                      setRemoving(order);
                    }}
                    className={iconButton}
                  >
                    <Trash2 aria-hidden className="size-5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {total > orders.length && (
        <p className="text-center text-sm text-slate">
          ნაჩვენებია ბოლო {orders.length} შეკვეთა {total}-დან.{" "}
          <Link href="/admin/orders?all=1" prefetch={false} className={textLink}>
            ყველას ჩვენება
          </Link>
        </p>
      )}

      {removing && (
        <ConfirmDialog
          title={`წავშალო შეკვეთა ${removing.number}?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (await act(removing.id, () => deleteOrder(removing.id))) setRemoving(null);
          }}
        >
          <p>
            შეკვეთა სამუდამოდ წაიშლება და ანალიტიკაში აღარ ჩაითვლება. წაშლა შეცდომით ჩაწერილისთვისაა — თუ გაყიდვა ჩაიშალა, ჯობს
            სტატუსი „გაუქმდა“ დააყენო.
          </p>
          {removing.fromStock > 0 && <p>მარაგიდან აღებული {removing.fromStock} ცალი მარაგში დაბრუნდება.</p>}
        </ConfirmDialog>
      )}

      {cancelling && (
        <ConfirmDialog
          title={`გავაუქმო შეკვეთა ${cancelling.number}?`}
          confirmLabel="შეკვეთის გაუქმება"
          cancelLabel="დახურვა"
          pending={pending}
          error={error}
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            if (await act(cancelling.id, () => moveOrder(cancelling.id, "cancelled"))) setCancelling(null);
          }}
        >
          <p>
            მარაგიდან აღებული {cancelling.fromStock} ცალი მარაგში დაბრუნდება და სხვა შეკვეთისთვის თავისუფალი გახდება. თუ ბოთლი რეალურად
            არ დაბრუნებულა ან დაზიანდა, ჩაწერე ის ზარალად („ფინანსები“ → „ხარჯები“).
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Sum({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate">{label}</dt>
      <dd className={cn("font-bold tabular-nums", tone)}>{value}</dd>
    </div>
  );
}
