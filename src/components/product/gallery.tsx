"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { useI18n } from "../i18n-provider";
import { FadingPhoto } from "./fading-photo";

/** The width the photo is asked for from the image CDN, in px; it is shown up to 560px wide. */
const PHOTO = 720;

/** How far a finger has to travel sideways before the photo changes, in px. */
const SWIPE = 40;

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

type GalleryProps = {
  /** Whose photos these are; with another variant the gallery starts over from its first photo. */
  variantId: string;
  /** Paths for `imageUrl()`, the variant's main photo first. */
  photos: string[];
  /** What every photo shows: "<model> <size> — <colour>". */
  alt: string;
};

/**
 * A variant's photos as on owalalife.com: one photo straight on the page and
 * under it an arrow either way around a dot per photo. A swipe across the
 * photo and the arrow keys turn to the next one as well.
 */
export function Gallery({ variantId, photos: all, alt }: GalleryProps) {
  const { messages } = useI18n();
  const dots = useRef<HTMLDivElement>(null);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const [broken, setBroken] = useState<string[]>([]);
  // The photo the visitor has turned to, and among whose photos; nobody has turned anything yet.
  const [place, setPlace] = useState<{ variantId: string; index: number } | null>(null);

  // A photo that could not be loaded is left out for good, here and for every other variant that has it.
  const photos = all.filter((photo) => !broken.includes(photo));
  const turnedTo = place?.variantId === variantId ? place.index : null;
  const index = Math.min(turnedTo ?? 0, photos.length - 1);
  const position = (at: number) => format(messages.product.photo, { index: at + 1, total: photos.length });

  const show = (at: number) => setPlace({ variantId, index: at });
  /** The photo `by` steps on; past either end the row starts over. */
  const stepped = (by: number) => (index + by + photos.length) % photos.length;
  const drop = (photo: string) => setBroken((known) => (known.includes(photo) ? known : [...known, photo]));

  const turnWithKeys = (event: KeyboardEvent) => {
    // With a modifier the arrows are the browser's: Alt + ← goes a page back.
    if (photos.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const to = stepped(by);
    show(to);
    // Focus resting on a dot moves along, so the dot that has it stays the one whose photo is on show.
    const dot = dots.current?.children[to];
    if (dot instanceof HTMLElement && dots.current?.contains(document.activeElement)) dot.focus();
  };

  const startSwipe = (event: PointerEvent) => {
    // A mouse has the arrows; dragging with it does what it does anywhere else.
    if (event.pointerType !== "mouse") touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const endSwipe = (event: PointerEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || start.id !== event.pointerId || photos.length < 2) return;
    const across = event.clientX - start.x;
    const along = event.clientY - start.y;
    // A finger that went left pulls the next photo in from the right.
    if (Math.abs(across) >= SWIPE && Math.abs(across) > Math.abs(along)) show(stepped(across < 0 ? 1 : -1));
  };

  return (
    <section aria-label={messages.product.photos} onKeyDown={turnWithKeys}>
      <div
        // The page keeps scrolling up and down under a finger and zooming under two; a move sideways is left
        // to the gallery. From `lg` up the gallery stays on screen while the choices scroll past (see
        // `product-view.tsx`): on a low screen the photo gives way, so that the dots under it stay in sight.
        className="relative mx-auto aspect-square w-full max-w-[560px] touch-pan-y touch-pinch-zoom lg:max-w-[min(560px,calc(100dvh-6.5rem))]"
        onPointerDown={startSwipe}
        onPointerUp={endSwipe}
        onPointerCancel={() => {
          touch.current = null;
        }}
      >
        {photos.length > 0 && (
          <FadingPhoto
            photo={photos[index]}
            size={PHOTO}
            lazy={false}
            alt={photos.length > 1 ? `${alt}, ${position(index)}` : alt}
            className="absolute inset-0 size-full object-contain"
            onError={drop}
          />
        )}
      </div>

      {/* The row keeps its height with a single photo too: picking another colour must not move the page. */}
      <div className="mt-2.5 flex h-10 items-center justify-center">
        {photos.length > 1 && (
          <>
            <Arrow icon={ChevronLeft} label={messages.product.previousPhoto} onClick={() => show(stepped(-1))} />
            <div ref={dots} className="mx-3 flex">
              {photos.map((photo, at) => (
                <button
                  key={photo}
                  type="button"
                  onClick={() => show(at)}
                  aria-label={position(at)}
                  aria-current={at === index ? "true" : undefined}
                  className={cn("grid h-10 w-6 cursor-pointer place-items-center rounded-full", focusRing)}
                >
                  <span className={cn("size-2.5 rounded-full border border-ink", at === index && "bg-graphite")} />
                </button>
              ))}
            </div>
            <Arrow icon={ChevronRight} label={messages.product.nextPhoto} onClick={() => show(stepped(1))} />
          </>
        )}
      </div>

      {/* Says where the visitor has turned to; picking another colour starts over without a word. */}
      <p role="status" className="sr-only">
        {turnedTo === null ? "" : position(index)}
      </p>
    </section>
  );
}

type ArrowProps = {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
};

function Arrow({ icon: Icon, label, onClick }: ArrowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "grid size-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-ink/[0.06]",
        focusRing,
      )}
    >
      <Icon aria-hidden strokeWidth={3} className="size-5" />
    </button>
  );
}
