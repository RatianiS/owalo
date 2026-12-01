"use client";

import { ShoppingBag } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { useCart } from "./cart-provider";
import { focusRing } from "./styles";
import { pieces } from "./texts";

/** The header's way into the cart, as at owalalife.com: a dark square with the bag, the number of pieces on its corner. */
export function CartButton() {
  const { messages } = useI18n();
  const cart = useCart();
  // The saved cart is only read once the page runs in the browser; until then there is no number to show.
  const count = cart.ready ? cart.count : 0;

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-controls="cart-panel"
      onClick={(event) => {
        // Safari leaves a clicked button unfocused; focused, it is where the dialog puts focus back on closing.
        event.currentTarget.focus();
        cart.open();
      }}
      className={cn(
        "relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-md bg-ink text-white",
        "transition-opacity hover:opacity-90",
        focusRing,
      )}
    >
      <ShoppingBag aria-hidden className="size-[22px]" />
      <span className="sr-only">{messages.nav.cart}</span>
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-ink tabular-nums ring-2 ring-ink">
          <span aria-hidden>{count}</span>
          <span className="sr-only">{pieces(count, messages)}</span>
        </span>
      )}
    </button>
  );
}
