"use client";

import type { ReactNode } from "react";
import { STATUS_LABELS, addDays, daysBetween, formatDay, formatMoney, isDay } from "@/lib/admin/format";
import { cn } from "@/lib/cn";
import type { OrderStatus } from "@/lib/order-types";
import { arrivalText } from "./order-parts";
import { inputClass, textareaClass } from "./styles";
import { Button, Field, Panel } from "./ui";

// What a sale says beside its products — who bought, the money, the days, the status, a note —, as the
// blocks of a form. Two forms are made of them: the order form, and the purchase form for the sale a
// purchase was made for. One set of fields, so that the two can never ask for a sale in two different ways.

/** The days a sale's goods usually take to come, offered as shortcuts. */
const USUAL_DAYS = [7, 14, 21, 30];

/** A number as typed: null for an empty field, NaN for what is no number. */
export const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

/** The same for sums on the screen: whatever is no number counts as nothing. */
export const amountOf = (value: string) => {
  const number = typedNumber(value);
  return number !== null && Number.isFinite(number) && number > 0 ? number : 0;
};

export const roundMoney = (value: number) => Math.round(value * 100) / 100;

/** A sale's fields as a form holds them: text as it is typed, days as "YYYY-MM-DD". */
export type OrderDetails = {
  customerName: string;
  customerPhone: string;
  /** What the buyer pays for delivery, and what has been paid so far — as typed. */
  delivery: string;
  paid: string;
  status: OrderStatus;
  orderedAt: string;
  /** "" while nobody knows when the goods are due. */
  expectedAt: string;
  /** The day a sold order was handed over. */
  completedAt: string;
  note: string;
};

/** The fields of a sale that is written down today, for a form that starts empty. */
export function newOrderDetails(today: string): OrderDetails {
  return { customerName: "", customerPhone: "", delivery: "", paid: "", status: "in_progress", orderedAt: today, expectedAt: "", completedAt: today, note: "" };
}

/** What a sale comes to: its lines and the delivery, what is paid of that, what is owed — and what was paid beyond it. */
export function orderSums(itemsTotal: number, details: Pick<OrderDetails, "delivery" | "paid">) {
  const deliveryGel = roundMoney(amountOf(details.delivery));
  const total = roundMoney(itemsTotal + deliveryGel);
  const paidGel = roundMoney(amountOf(details.paid));
  return { deliveryGel, total, paidGel, remaining: Math.max(0, roundMoney(total - paidGel)), overpaid: Math.max(0, roundMoney(paidGel - total)) };
}

/** What the fields a form sends as: the part of `OrderInput` that is neither its id nor its lines. */
export function detailsInput(details: OrderDetails) {
  return {
    customerName: details.customerName,
    customerPhone: details.customerPhone,
    deliveryGel: typedNumber(details.delivery),
    paidGel: typedNumber(details.paid),
    status: details.status,
    orderedAt: details.orderedAt,
    expectedAt: details.expectedAt || null,
    completedAt: details.status === "sold" ? details.completedAt || null : null,
    note: details.note,
  };
}

type FieldsProps = {
  details: OrderDetails;
  onChange: (patch: Partial<OrderDetails>) => void;
  /** What a form adds under the block's own fields. */
  children?: ReactNode;
};

/** Who bought: a name, and a phone where there is one. */
export function BuyerPanel({ details, onChange, children }: FieldsProps) {
  return (
    <Panel title="მყიდველი">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ვინ იყიდა">
          <input value={details.customerName} onChange={(event) => onChange({ customerName: event.target.value })} required maxLength={80} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="ტელეფონი" aside="არასავალდებულო">
          <input
            value={details.customerPhone}
            onChange={(event) => onChange({ customerPhone: event.target.value })}
            type="tel"
            inputMode="tel"
            maxLength={24}
            autoComplete="off"
            className={inputClass}
          />
        </Field>
      </div>
      {children}
    </Panel>
  );
}

/** The money: what the products come to, the delivery fee, the total, what is paid and what is still owed. */
export function MoneyPanel({ details, onChange, itemsTotal, children }: FieldsProps & { itemsTotal: number }) {
  const { total, remaining, overpaid } = orderSums(itemsTotal, details);
  return (
    <Panel title="თანხა">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-sm font-bold">პროდუქტები</p>
          <p className="flex h-12 items-center rounded-xl bg-fog px-4 text-lg font-bold tabular-nums">{formatMoney(itemsTotal)}</p>
        </div>
        <Field label="მიტანის საფასური, ₾" aside="არასავალდებულო" hint="რასაც მყიდველი მიტანაში იხდის. შემოსავლებში ცალკე ჩანს.">
          <input
            value={details.delivery}
            onChange={(event) => onChange({ delivery: event.target.value })}
            inputMode="decimal"
            placeholder="0"
            maxLength={9}
            className={cn(inputClass, "tabular-nums")}
          />
        </Field>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <p className="mb-1.5 text-sm font-bold">ჯამი</p>
          <p className="flex h-12 items-center rounded-xl bg-fog px-4 text-lg font-bold tabular-nums">{formatMoney(total)}</p>
        </div>
        <Field label="გადაიხადა, ₾">
          <input
            value={details.paid}
            onChange={(event) => onChange({ paid: event.target.value })}
            inputMode="decimal"
            placeholder="0"
            maxLength={10}
            className={cn(inputClass, "tabular-nums")}
          />
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-bold">დარჩა გადასახდელი</p>
          <p aria-live="polite" className={cn("flex h-12 items-center rounded-xl bg-fog px-4 text-lg font-bold tabular-nums", remaining > 0 && "text-crimson")}>
            {formatMoney(remaining)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={total === 0} onClick={() => onChange({ paid: String(total) })}>
          სრულად გადაიხადა
        </Button>
        <Button size="sm" disabled={total === 0} onClick={() => onChange({ paid: String(roundMoney(total / 2)) })}>
          ნახევარი
        </Button>
        <Button size="sm" onClick={() => onChange({ paid: "" })}>
          არაფერი
        </Button>
        {overpaid > 0 && <p className="text-sm text-amber-800">გადახდილი ჯამზე {formatMoney(overpaid)}-ით მეტია.</p>}
      </div>
      {children}
    </Panel>
  );
}

type TermsProps = FieldsProps & {
  /** The statuses the form offers. */
  statuses: readonly OrderStatus[];
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
};

/** The days and the status: when it was ordered, when the goods are due, where the sale stands — and, once sold, when it was handed over. */
export function TermsPanel({ details, onChange, statuses, today, children }: TermsProps) {
  const { orderedAt, expectedAt, status } = details;
  // The day of arrival, as a number of days from the sale.
  const days = isDay(orderedAt) && isDay(expectedAt) ? daysBetween(orderedAt, expectedAt) : null;
  const setDays = (value: number | null) => onChange({ expectedAt: value === null || !isDay(orderedAt) ? "" : addDays(orderedAt, value) });

  return (
    <Panel title="ვადა და სტატუსი">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="შეკვეთის თარიღი">
          <input type="date" value={orderedAt} onChange={(event) => onChange({ orderedAt: event.target.value })} required className={inputClass} />
        </Field>
        <div>
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
            <Field label="რამდენ დღეში">
              <input
                value={days === null ? "" : String(days)}
                onChange={(event) => {
                  const value = typedNumber(event.target.value);
                  setDays(value !== null && Number.isInteger(value) && value >= 0 && value <= 3650 ? value : null);
                }}
                inputMode="numeric"
                placeholder="—"
                maxLength={4}
                className={cn(inputClass, "tabular-nums")}
              />
            </Field>
            <Field label="ჩამოსვლის თარიღი">
              <input type="date" value={expectedAt} onChange={(event) => onChange({ expectedAt: event.target.value })} className={inputClass} />
            </Field>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {USUAL_DAYS.map((usual) => (
          <Button key={usual} size="sm" look={days === usual ? "primary" : "quiet"} onClick={() => setDays(usual)}>
            {usual} დღე
          </Button>
        ))}
        <Button size="sm" look={expectedAt ? "quiet" : "primary"} onClick={() => onChange({ expectedAt: "" })}>
          უცნობია
        </Button>
        {isDay(expectedAt) && (
          <p className="text-sm text-slate">
            {arrivalText(expectedAt, today).text} · {formatDay(expectedAt)}
          </p>
        )}
      </div>

      <fieldset className="mt-5">
        <legend className="mb-1.5 text-sm font-bold">სტატუსი</legend>
        <div className="flex flex-wrap gap-2">
          {statuses.map((entry) => (
            <label key={entry} className="relative cursor-pointer">
              <input type="radio" name="status" value={entry} checked={status === entry} onChange={() => onChange({ status: entry })} className="peer sr-only" />
              <span
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold transition-colors",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                  status === entry ? "bg-ink text-white" : "bg-haze text-ink hover:bg-line",
                )}
              >
                {STATUS_LABELS[entry]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {status === "sold" && (
        <Field label="ჩაბარების თარიღი" hint="ამ დღით ჩაითვლება გაყიდვა შემოსავალსა და მოგებაში." className="mt-4 sm:max-w-xs">
          <input type="date" value={details.completedAt} onChange={(event) => onChange({ completedAt: event.target.value })} required className={inputClass} />
        </Field>
      )}
      {children}
    </Panel>
  );
}

/** A note under a heading of its own: the form says what it is about. */
export function NotePanel({ title, value, onChange, placeholder, rows = 3 }: { title: string; value: string; onChange: (value: string) => void; placeholder: string; rows?: number }) {
  return (
    <Panel title={title}>
      <label>
        <span className="sr-only">{title}</span>
        <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={rows} maxLength={1000} placeholder={placeholder} className={textareaClass} />
      </label>
    </Panel>
  );
}
