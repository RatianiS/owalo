"use client";

import { useEffect, useState } from "react";
import { photoSrcSet, photoUrl } from "@/lib/images";
import { cn } from "@/lib/accents";

type BottlePhotoProps = {
  /** Amazon image id. */
  id: string;
  alt: string;
  /** Approximate display height in px, used to request the right image size. */
  height: number;
  className?: string;
};

/**
 * Product photo that keeps showing the current bottle until the next one has
 * loaded, then fades it in — so switching colours never flashes empty.
 */
export function BottlePhoto({ id, alt, height, className }: BottlePhotoProps) {
  const [shownId, setShownId] = useState(id);

  useEffect(() => {
    if (id === shownId) return;
    let active = true;
    const next = new window.Image();
    next.srcset = photoSrcSet(id, height);
    next.src = photoUrl(id, height);
    const show = () => {
      if (active) setShownId(id);
    };
    next.decode().then(show, show);
    return () => {
      active = false;
    };
  }, [id, shownId, height]);

  return (
    <img
      key={shownId}
      src={photoUrl(shownId, height)}
      srcSet={photoSrcSet(shownId, height)}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn("animate-fade-in", className)}
    />
  );
}
