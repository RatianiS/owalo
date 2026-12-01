"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { useCart } from "./cart-provider";
import { CartView } from "./cart-view";
import { CheckoutForm } from "./checkout-form";
import { OrderSuccess } from "./order-success";
import { focusRing, gutter } from "./styles";
import { pieces } from "./texts";
import { useCheckout } from "./use-checkout";

/**
 * The cart, the order form and the confirmation — three views of one dialog:
 * a bottom sheet on phones, from `sm` up a drawer down the right edge, as the cart of owalalife.com is.
 */
export function CartPanel() {
  const { messages } = useI18n();
  const cart = useCart();
  const checkout = useCheckout();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const pressedBackdrop = useRef(false);

  const { isOpen, close } = cart;
  const { stage, sending } = checkout;
  const title = {
    cart: messages.cart.title,
    checkout: messages.checkout.title,
    success: messages.success.title,
  }[stage.view];
  // What the panel shows. A cart without lines counts as a screen of its own: its list and buttons are gone.
  const screen = stage.view === "cart" && cart.items.length === 0 ? "empty" : stage.view;

  // The cart says whether the panel shows and the dialog follows; Escape, which closes it natively,
  // reports back through onClose. Whenever the panel opens or changes its screen — which takes the
  // controls of the last one away, the focused one included — focus starts again from the title.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
    if (isOpen) titleRef.current?.focus();
  }, [isOpen, screen]);

  return (
    <dialog
      ref={dialogRef}
      id="cart-panel"
      data-view={stage.view}
      aria-labelledby="cart-panel-title"
      onCancel={(event) => {
        // An order on its way can't be called back, so the panel stays until the shop has answered.
        if (sending) event.preventDefault();
      }}
      onClose={(event) => {
        // The browser reports a closing a moment after the fact; by then the panel may be open again.
        if (!event.currentTarget.open) close();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // The content fills the dialog, so a click on the dialog itself is a click on the backdrop. It has to
        // begin there as well: selecting text in a field and letting go outside the panel must not close it.
        if (event.target === event.currentTarget && pressedBackdrop.current && !sending) close();
      }}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white text-ink shadow-2xl",
        "open:animate-sheet-up sm:mt-0 sm:ml-auto sm:h-dvh sm:max-h-none sm:max-w-md sm:rounded-none",
        "sm:open:animate-slide-in-right",
        // The rule that stills every animation for visitors who asked for less motion doesn't reach a backdrop.
        "backdrop:bg-ink/40 motion-safe:backdrop:animate-fade-in",
      )}
    >
      <div className="flex max-h-[inherit] flex-col sm:h-full sm:max-h-none">
        <header className={cn("flex items-start gap-4 border-b border-line pt-5 pb-4", gutter)}>
          <div className="min-w-0 flex-1">
            <h2
              id="cart-panel-title"
              ref={titleRef}
              tabIndex={-1}
              className={cn("w-fit rounded-sm text-2xl font-bold", focusRing)}
            >
              {title}
            </h2>
            {screen === "cart" && (
              <p className="mt-1 text-sm text-slate tabular-nums">{pieces(cart.count, messages)}</p>
            )}
          </div>
          <button
            type="button"
            onClick={close}
            disabled={sending}
            aria-label={messages.cart.close}
            className={cn(
              // Pulled up and out, so that the cross lines up with the title and with the right edge of the lines below.
              "-mt-1 -mr-3 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full transition-colors",
              "hover:bg-mist disabled:pointer-events-none disabled:opacity-40",
              focusRing,
            )}
          >
            <X aria-hidden className="size-6" />
          </button>
        </header>

        {stage.view === "cart" && (
          <CartView unavailable={checkout.unavailable} onCheckout={checkout.showCheckout} onNavigate={close} />
        )}
        {stage.view === "checkout" && <CheckoutForm checkout={checkout} />}
        {stage.view === "success" && <OrderSuccess confirmation={stage.confirmation} onDone={close} />}
      </div>
    </dialog>
  );
}
