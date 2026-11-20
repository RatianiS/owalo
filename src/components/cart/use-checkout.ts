"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import {
  ORDER_FIELDS,
  customerErrors,
  lineKey,
  type CustomerInput,
  type FieldErrors,
  type OrderField,
  type OrderResponse,
} from "@/lib/order-types";
import { useCart } from "./cart-provider";
import { placeOrder, trimCustomer } from "./place-order";

/** What the shop answered to an accepted order. */
export type Confirmation = { orderNumber: string; totalGel: number; messengerUrl: string | null };

/** Where the visitor is in the panel. */
export type Stage = { view: "cart" } | { view: "checkout" } | { view: "success"; confirmation: Confirmation };

/** Why an order as a whole didn't go through; each one is a text in `messages.errors`. */
export type Failure = "empty" | "rateLimited" | "server" | "network";

export type Checkout = ReturnType<typeof useCheckout>;

const NO_CUSTOMER: CustomerInput = { name: "", phone: "", city: "", address: "", note: "" };

/**
 * The way from the cart to a placed order: which view the panel shows, what the
 * visitor has typed so far, and the exchange with POST /api/orders.
 */
export function useCheckout() {
  const { locale } = useI18n();
  const cart = useCart();
  const [stage, setStage] = useState<Stage>({ view: "cart" });
  // Kept here rather than in the form, so it survives a look back at the cart. It is personal data: never saved.
  const [customer, setCustomer] = useState(NO_CUSTOMER);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  /** The lines the shop turned down as out of stock, as `lineKey`s. */
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  // `sending` reaches the button with the next render; a second click or Enter can be quicker than that.
  const inFlight = useRef(false);

  const showCart = () => {
    setStage({ view: "cart" });
    setFieldErrors({});
    setFailure(null);
  };

  // Whichever view the panel is closed on, it opens with the cart next time — unless an order is still on
  // its way: that one keeps its view for the shop's answer. This follows the cart's own state rather than the
  // dialog's close event, which the browser may deliver only after the panel has been opened again.
  const [wasOpen, setWasOpen] = useState(cart.isOpen);
  if (wasOpen !== cart.isOpen) {
    setWasOpen(cart.isOpen);
    if (!cart.isOpen && !sending) showCart();
  }

  // An order form for an empty cart is of no use — and the cart can empty under an open form: the shop's
  // other tabs share it.
  if (stage.view === "checkout" && cart.items.length === 0 && !sending) showCart();

  const edit = (field: OrderField, value: string) => {
    setCustomer((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  };

  /** Shows the errors under their fields and puts the visitor on the first one. False when there is none. */
  const reject = (form: HTMLFormElement, errors: FieldErrors) => {
    const first = ORDER_FIELDS.find((field) => errors[field]);
    if (!first) return false;
    setFieldErrors(errors);
    const control = form.elements.namedItem(first);
    if (control instanceof HTMLElement) control.focus();
    return true;
  };

  const conclude = (form: HTMLFormElement, reply: OrderResponse | "network") => {
    if (reply === "network") {
      setFailure("network");
      return;
    }
    if (reply.ok) {
      const { orderNumber, totalGel, messengerUrl } = reply;
      setStage({ view: "success", confirmation: { orderNumber, totalGel, messengerUrl } });
      setCustomer(NO_CUSTOMER);
      setFieldErrors({});
      cart.clear();
      return;
    }
    if (reply.error === "invalid" && reject(form, reply.fields ?? {})) return;
    if (reply.error === "unavailable") {
      const refused = reply.unavailable ?? [];
      if (cart.items.some((item) => refused.includes(lineKey(item.handle, item.sku)))) {
        setUnavailable(refused);
        showCart();
        return;
      }
    }
    // "invalid" without a field and "unavailable" without a line leave the visitor nothing to put right,
    // so they count as the shop's own error.
    setFailure(reply.error === "empty" || reply.error === "rateLimited" ? reply.error : "server");
  };

  const submit = async (form: HTMLFormElement) => {
    // The server's own rules, applied here first so that most mistakes never need a round trip.
    if (inFlight.current || reject(form, customerErrors(customer))) return;

    inFlight.current = true;
    setSending(true);
    setFailure(null);
    const reply = await placeOrder({
      items: cart.items.map(({ handle, sku, quantity }) => ({ handle, sku, quantity })),
      customer: trimCustomer(customer),
      locale,
      // Read from the page, not from state: a bot fills the field in without the events React listens to.
      website: String(new FormData(form).get("website") ?? ""),
    });
    inFlight.current = false;
    setSending(false);
    // Should the panel have been closed in the meantime, it comes back: the answer has to be seen.
    cart.open();
    conclude(form, reply);
  };

  return {
    stage,
    customer,
    fieldErrors,
    failure,
    unavailable,
    sending,
    edit,
    submit,
    showCart,
    showCheckout: () => setStage({ view: "checkout" }),
  };
}
