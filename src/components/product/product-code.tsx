"use client";

import { useId } from "react";
import { format } from "@/i18n/config";
import type { Variant } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { SOCIALS } from "@/lib/shop";
import { useI18n } from "../i18n-provider";
import { Price } from "../price";
import { SocialIcon } from "../social-icon";
import { BottomBar } from "./bottom-bar";
import { copyTextOnLeaving } from "./clipboard";
import { CodeButton } from "./code-button";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** The bar's pill: the code button, or the word that a colour is sold out. */
const pill = "flex h-[50px] w-full items-center rounded-full px-4 text-base font-bold sm:px-6";

/**
 * A way to write to the shop, beside the code: a round button that is all mark while the bar is one row at the
 * bottom of the screen, and a pill with the name beside the mark from `lg` up, where the two share a row of
 * their own under the code.
 */
const writeLink = cn(
  "inline-flex size-[50px] shrink-0 items-center justify-center rounded-full border border-ink bg-white text-base font-bold text-ink",
  "transition-colors hover:bg-ink hover:text-white lg:w-auto lg:flex-1 lg:gap-2.5 lg:px-6",
);

/**
 * The end of the buy box while the shop takes no orders on the site: the price, the code of the variant on
 * show, and the two places to write it to the shop — Instagram and Facebook, each opened with the code copied
 * already, to be pasted into the message. Below `lg` the three stay at the bottom of the screen, so a photo of
 * the screen — the other thing a visitor may send the shop — carries the code too.
 */
export function ProductCode({ variant }: { variant: Variant }) {
  const { messages } = useI18n();
  const hintId = useId();

  return (
    <>
      {/* Said aloud when another size or material changes it. */}
      <p aria-live="polite" className="mt-6 text-2xl font-bold text-graphite">
        <Price gel={variant.gel} wasGel={variant.wasGel} discount={variant.discount} messages={messages} />
      </p>

      <BottomBar>
        {variant.available ? (
          // The bar is as tall as one button and no taller: the row only breaks where it is told to, from `lg`
          // up — and on a screen too narrow for the three, where a second row is better than a code cut short.
          <div className="flex flex-wrap gap-2">
            <CodeButton
              // Another colour is another code: the button starts over.
              key={variant.sku}
              sku={variant.sku}
              wordy
              // As on Owala's button, the tint of the colour on show; one without a tint keeps the site's ink.
              style={{ backgroundColor: variant.button, color: variant.buttonText }}
              className={cn(
                pill,
                "flex-1 justify-between gap-2 whitespace-nowrap bg-ink text-white transition-colors duration-300 hover:opacity-90",
                "sm:gap-3 lg:basis-full",
                focusRing,
              )}
            />
            {SOCIALS.map((social) => {
              const label = format(messages.product.writeOn, { network: social.name });
              return (
                <a
                  key={social.id}
                  href={social.chat}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  // What else the link does — it copies the code — is said by the line under the bar.
                  aria-describedby={hintId}
                  title={label}
                  onClick={() => copyTextOnLeaving(variant.sku)}
                  className={cn(writeLink, focusRing)}
                >
                  <SocialIcon id={social.id} className="size-[22px] shrink-0 lg:size-5" />
                  <span className="max-lg:hidden">{social.name}</span>
                </a>
              );
            })}
          </div>
        ) : (
          <p className={cn(pill, "justify-center bg-haze text-slate")}>{messages.stock.soldOut}</p>
        )}
      </BottomBar>

      <div aria-live="polite">
        {!variant.available && <p className="mt-3 text-sm text-slate">{messages.product.soldOutNote}</p>}
      </div>
      <p id={hintId} className="mt-3 text-sm text-slate">
        {variant.available ? messages.product.howToOrder : `${messages.product.sku}: ${variant.sku}`}
      </p>
    </>
  );
}
