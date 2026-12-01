"use client";

import type { Variant } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { Price } from "../price";
import { BottomBar } from "./bottom-bar";
import { CodeButton } from "./code-button";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** The bar's pill: the code button, or the word that a colour is sold out. */
const pill = "flex h-[50px] w-full items-center rounded-full px-6 text-base font-bold";

/**
 * The end of the buy box while the shop takes no orders on the site: the price, and the code of the variant on
 * show with the way to order by it. Below `lg` the code stays at the bottom of the screen, so a photo of the
 * screen — the other thing a visitor may show the shop — carries it too.
 */
export function ProductCode({ variant }: { variant: Variant }) {
  const { messages } = useI18n();

  return (
    <>
      {/* Said aloud when another size or material changes it. */}
      <p aria-live="polite" className="mt-6 text-2xl font-bold text-graphite">
        <Price gel={variant.gel} wasGel={variant.wasGel} discount={variant.discount} messages={messages} />
      </p>

      <BottomBar>
        {variant.available ? (
          <CodeButton
            // Another colour is another code: the button starts over.
            key={variant.sku}
            sku={variant.sku}
            wordy
            // As on Owala's button, the tint of the colour on show; one without a tint keeps the site's ink.
            style={{ backgroundColor: variant.button, color: variant.buttonText }}
            className={cn(pill, "justify-between gap-3 bg-ink text-white transition-colors duration-300 hover:opacity-90", focusRing)}
          />
        ) : (
          <p className={cn(pill, "justify-center bg-haze text-slate")}>{messages.stock.soldOut}</p>
        )}
      </BottomBar>

      <div aria-live="polite">
        {!variant.available && <p className="mt-3 text-sm text-slate">{messages.product.soldOutNote}</p>}
      </div>
      <p className="mt-3 text-sm text-slate">
        {variant.available ? messages.product.howToOrder : `${messages.product.sku}: ${variant.sku}`}
      </p>
    </>
  );
}
