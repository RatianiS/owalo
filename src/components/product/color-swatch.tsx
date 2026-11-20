"use client";

import { cn } from "@/lib/cn";
import { imageUrl } from "@/lib/images";

/** The width the photo is asked for from the image CDN, in px: twice the circle's 70, for sharp screens. */
const PHOTO = 140;

type ColorSwatchProps = {
  /** Radio group name — swatches sharing it act as one set of options. */
  group: string;
  /** The colour's name, as Owala writes it. */
  name: string;
  /** What the tooltip and screen readers say — the name plus whatever else matters here. */
  label: string;
  /** The colour's main photo: a path for `imageUrl()`. */
  image: string;
  checked: boolean;
  onSelect: () => void;
  /** Dimmed and struck through, but still selectable. */
  soldOut?: boolean;
};

/**
 * A colour as owalalife.com offers it: the bottle's whole photo in a circle.
 * Behind the look is a radio button, so the keyboard and screen readers get a
 * plain set of options.
 */
export function ColorSwatch({ group, name, label, image, checked, onSelect, soldOut = false }: ColorSwatchProps) {
  return (
    <label title={label} className="relative block size-16 cursor-pointer sm:size-[70px]">
      <input type="radio" name={group} value={name} checked={checked} onChange={onSelect} className="peer sr-only" />
      <span
        className={cn(
          "absolute inset-0 overflow-hidden rounded-full bg-[#ececec]/20",
          checked ? "border-2 border-ink shadow-[0_1px_1px_rgba(0,0,0,0.15)]" : "border border-line",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
        )}
      >
        <img
          src={imageUrl(image, PHOTO, { still: true })}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn("size-full object-contain", soldOut && "opacity-40")}
        />
        {soldOut && <span className="absolute top-1/2 left-0 h-px w-full -rotate-45 bg-ink/60" />}
      </span>
      <span className="sr-only">{label}</span>
    </label>
  );
}
