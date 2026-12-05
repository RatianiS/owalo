"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Check, Copy } from "lucide-react";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { copyText } from "./clipboard";

/** How long the button says that the code was copied, in ms. */
const COPIED_FOR = 2000;

type CodeButtonProps = {
  /** The variant's code as Owala prints it, e.g. "C06171". */
  sku: string;
  /** With the word "copy" beside the icon — from `sm` up, where a row it shares has room for it. */
  wordy?: boolean;
  /**
   * How the button looks is its place's to say — a card's pill, or the product page's bar in the colour's
   * tint — and so is how it is laid out: a flex row of the code and the icon.
   */
  className?: string;
  style?: CSSProperties;
};

/**
 * A product's code on a button that copies it. While the shop takes no orders on the site, the code is what a
 * visitor writes to the shop — or sends it, on a photo of the screen. So the code is written out on the
 * button, never behind a click.
 *
 * Give it the code as its `key` where the code can change under it: a new code starts as not copied.
 */
export function CodeButton({ sku, wordy = false, className, style }: CodeButtonProps) {
  const { messages } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_FOR);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const Icon = copied ? Check : Copy;

  return (
    <button
      type="button"
      aria-label={format(messages.product.copyCode, { code: sku })}
      onClick={() => {
        void copyText(sku).then(setCopied);
      }}
      style={style}
      className={cn("cursor-pointer", className)}
    >
      <span>
        {messages.product.sku}: <span className="tabular-nums">{sku}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5">
        <Icon aria-hidden className="size-4" />
        {wordy && <span className="max-sm:hidden">{copied ? messages.product.codeCopied : messages.product.copy}</span>}
      </span>
      {/* The button's name stays what it does; that it is done is said aloud from here. */}
      <span role="status" className="sr-only">
        {copied ? messages.product.codeCopied : ""}
      </span>
    </button>
  );
}
