"use client";

import type { ChangeEvent } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { OPTIONAL_FIELDS, ORDER_LIMITS, lineKey, type OrderField } from "@/lib/order-types";
import { formatGel } from "@/lib/pricing";
import { useCart } from "./cart-provider";
import { alertBox, gutter, primaryButton, quietButton } from "./styles";
import { lineName } from "./texts";
import type { Checkout } from "./use-checkout";

/** The second view of the panel: who the order is for and where it goes — and the button that sends it. */
export function CheckoutForm({ checkout }: { checkout: Checkout }) {
  const { messages } = useI18n();
  const cart = useCart();
  const { failure, sending } = checkout;
  const labels = messages.checkout;

  return (
    <form
      id="checkout-form"
      // Never GET: should the page's script ever fail, what was typed must not end up in the address bar.
      method="post"
      // The checks are our own, so that their texts come in the visitor's language and under the fields.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void checkout.submit(event.currentTarget);
      }}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      {/* Honeypot: a bot fills in every field it finds; people neither see nor reach this one. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="sr-only" />

      <div className={cn("min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain py-5", gutter)}>
        <Field checkout={checkout} name="name" label={labels.name} autoComplete="name" />
        <Field
          checkout={checkout}
          name="phone"
          label={labels.phone}
          hint={labels.phoneHint}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
        />
        <Field checkout={checkout} name="city" label={labels.city} autoComplete="address-level2" />
        <Field checkout={checkout} name="address" label={labels.address} autoComplete="street-address" />
        <Field checkout={checkout} name="note" label={labels.note} multiline />

        <section aria-labelledby="checkout-summary" className="rounded-xl bg-fog p-4">
          <h3 id="checkout-summary" className="text-sm font-bold">
            {messages.cart.items}
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-slate">
            {cart.items.map((item) => (
              <li key={lineKey(item.handle, item.sku)} className="flex justify-between gap-4">
                <span className="min-w-0 text-pretty">
                  <span className="tabular-nums">{item.quantity} ×</span> {lineName(item, messages)}
                </span>
                <span className="shrink-0 tabular-nums">{formatGel(item.gel * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-baseline justify-between gap-4 border-t border-line pt-3 font-bold">
            <span>{messages.cart.total}</span>
            <span id="checkout-total" className="text-lg tabular-nums">
              {formatGel(cart.totalGel)}
            </span>
          </p>
        </section>

        <p className="text-sm text-slate">{labels.contactNote}</p>
      </div>

      {/* The button of text alone that closes the form brings its own air, so the panel adds less under it. */}
      <footer className={cn("border-t border-line pt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]", gutter)}>
        {failure && (
          <p role="alert" id="checkout-error" className={cn(alertBox, "mb-3")}>
            {messages.errors[failure]}
          </p>
        )}
        <button type="submit" disabled={sending} className={cn(primaryButton, "w-full")}>
          {sending && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
          {sending ? labels.sending : labels.submit}
        </button>
        <button
          type="button"
          onClick={checkout.showCart}
          disabled={sending}
          className={cn(quietButton, "mt-1 w-full")}
        >
          <ArrowLeft aria-hidden className="size-4" />
          {messages.cart.backToCart}
        </button>
      </footer>
    </form>
  );
}

type FieldProps = {
  checkout: Checkout;
  name: OrderField;
  label: string;
  /** A line of help that stays under the field, e.g. what a phone number looks like. */
  hint?: string;
  /** Several lines of text rather than one. */
  multiline?: boolean;
  type?: "tel";
  inputMode?: "tel";
  autoComplete?: string;
};

/** A field of the order form with its label, its length limit and, after a failed attempt, its error. */
function Field({ checkout, name, label, hint, multiline = false, ...input }: FieldProps) {
  const { messages } = useI18n();
  const id = `checkout-${name}`;
  const error = checkout.fieldErrors[name];
  const optional = OPTIONAL_FIELDS.includes(name);
  const control = {
    id,
    name,
    value: checkout.customer[name],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => checkout.edit(name, event.target.value),
    maxLength: ORDER_LIMITS[name],
    required: !optional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": cn(error && `${id}-error`, hint && `${id}-hint`) || undefined,
    className: cn(
      "mt-1.5 block w-full rounded-xl border bg-white px-4 text-base",
      "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink",
      multiline ? "resize-none py-3" : "h-12",
      // A field that was turned down stays red while it is being put right: focus lands on it first.
      error ? "border-rose-600" : "border-line focus-visible:border-ink",
    ),
  };

  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3 text-sm font-bold">
        {label}
        {optional && <span className="font-normal text-slate">{messages.checkout.optional}</span>}
      </label>
      {multiline ? <textarea rows={3} {...control} /> : <input type="text" {...input} {...control} />}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-700">
          {messages.errors[error]}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-slate">
          {hint}
        </p>
      )}
    </div>
  );
}
