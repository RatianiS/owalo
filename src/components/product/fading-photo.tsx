"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { imageSrcSet, imageUrl } from "@/lib/images";

const LESS_MOTION = "(prefers-reduced-motion: reduce)";

/** How long the cross-fade takes, in ms — the length of `fade-in` and `fade-out` in globals.css. */
const FADE = 300;

type FadingPhotoProps = {
  /** A path for `imageUrl()`. */
  photo: string;
  /** About how wide the photo is shown, in px. */
  size: number;
  alt: string;
  /** Show a still frame even of a rotating GIF. */
  still?: boolean;
  /** Off for the photos a visitor sees first. */
  lazy?: boolean;
  /** Goes on both layers of the cross-fade, so it has to pin them to the same box. */
  className?: string;
  /** The photo on show could not be loaded. */
  onError?: (photo: string) => void;
};

/**
 * A product photo that keeps showing the current picture until the next one
 * has loaded, then cross-fades to it — so switching colours never flashes empty.
 */
export function FadingPhoto({ photo, size, alt, still = false, lazy = true, className, onError }: FadingPhotoProps) {
  const [shown, setShown] = useState(photo);
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    if (photo === shown) return;
    let active = true;
    // Load what the page is about to show: the still frame for a visitor who asked for less motion.
    const options = { still: still || window.matchMedia(LESS_MOTION).matches };
    const next = new window.Image();
    next.srcset = imageSrcSet(photo, size, options);
    next.src = imageUrl(photo, size, options);
    const show = () => {
      if (!active) return;
      setLeaving(shown);
      setShown(photo);
    };
    // A photo that fails to load is put on show as well: its own error event then reports it.
    next.decode().then(show, show);
    return () => {
      active = false;
    };
  }, [photo, shown, size, still]);

  // The cross-fade is ended by the clock, not by its animations: where those do not run — in a background
  // tab, in a browser told not to animate — their end would never come, and neither would the new picture.
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), FADE);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  return (
    <>
      {leaving && (
        <Photo
          key={leaving}
          photo={leaving}
          size={size}
          still={still}
          alt=""
          aria-hidden
          className={cn("animate-fade-out", className)}
        />
      )}
      <Photo
        key={shown}
        photo={shown}
        size={size}
        still={still}
        alt={alt}
        loading={lazy ? "lazy" : undefined}
        decoding={lazy ? "async" : undefined}
        fetchPriority={lazy ? undefined : "high"}
        // Only a picture that takes another's place fades in; the first one is simply there.
        className={cn(leaving && "animate-fade-in", className)}
        onError={() => onError?.(shown)}
      />
    </>
  );
}

type PhotoProps = Omit<ComponentProps<"img">, "src" | "srcSet"> & Pick<FadingPhotoProps, "photo" | "size"> & { still: boolean };

function Photo({ photo, size, still, alt, ...img }: PhotoProps) {
  const srcSet = imageSrcSet(photo, size, { still });
  const stillSrcSet = imageSrcSet(photo, size, { still: true });

  return (
    <picture className="contents">
      {/* A rotating GIF holds still for visitors who asked their device for less motion. */}
      {stillSrcSet !== srcSet && <source media={LESS_MOTION} srcSet={stillSrcSet} />}
      <img src={imageUrl(photo, size, { still })} srcSet={srcSet} alt={alt} {...img} />
    </picture>
  );
}
