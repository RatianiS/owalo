"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { imageSrcSet, imageUrl } from "@/lib/images";
import { useI18n } from "../i18n-provider";
import { homeContainer } from "./styles";

/** How long a slide stays before the next one comes, in ms. */
const STAY = 7000;

/** A swipe has to travel this far sideways to turn the slide, in px. */
const SWIPE = 48;

/**
 * The scenes a slide can be set in: a wall, and a table along its foot for the
 * bottles to stand on — the make-up of Owala's banner photos, drawn in colour.
 */
const scenes = {
  caramel: { wall: "bg-[linear-gradient(180deg,#cf9a5c_0%,#b97a3c_100%)]", table: "bg-[linear-gradient(180deg,#7c2436_0%,#5c1626_100%)]" },
  berry: { wall: "bg-[linear-gradient(180deg,#8c2a3f_0%,#6b1c2d_100%)]", table: "bg-[linear-gradient(180deg,#3f0f1b_0%,#2b0911_100%)]" },
  pine: { wall: "bg-[linear-gradient(180deg,#3f7265_0%,#2c564b_100%)]", table: "bg-[linear-gradient(180deg,#d9c4a0_0%,#c2a97f_100%)]" },
} as const;

/** Owala's two buttons — the red of a holiday, the blue of everything else — and a white one for dark scenes. */
const buttons = {
  crimson: "bg-crimson text-white",
  navy: "bg-navy text-white",
  white: "bg-white text-ink",
} as const;

export type HeroSlide = {
  id: string;
  scene: keyof typeof scenes;
  button: keyof typeof buttons;
  title: string;
  text: string;
  /** The button's text and where it leads. */
  cta: string;
  href: string;
  /** Product photos that stand in the scene, left to right: paths for `imageUrl()`. */
  photos: string[];
  /**
   * A photograph of the shop's own to fill the slide instead of the drawn scene:
   * an address below /public, e.g. "/home/banner-1.jpg".
   */
  picture?: string;
};

/**
 * The banner the home page opens with, built to the measure of Owala's: wide
 * slides with a white headline, a line under it and one round button, turning
 * by themselves until the visitor shows interest in one.
 */
export function HeroBanner({ slides }: { slides: HeroSlide[] }) {
  const { messages } = useI18n();
  const { hero } = messages.home;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  /** The visitor is pointing at the banner or has the keyboard in it: the slide waits. */
  const [held, setHeld] = useState(false);
  const swipeFrom = useRef<number | null>(null);

  const count = slides.length;
  const turn = (to: number) => setIndex((to + count) % count);

  useEffect(() => {
    if (!playing || held || count < 2) return;
    // Visitors who asked their device for less motion turn the slides themselves.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % count), STAY);
    return () => window.clearTimeout(timer);
  }, [playing, held, count, index]);

  if (count === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={hero.label}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onPointerDown={(event) => {
        swipeFrom.current = event.clientX;
      }}
      onPointerUp={(event) => {
        const travelled = swipeFrom.current === null ? 0 : event.clientX - swipeFrom.current;
        swipeFrom.current = null;
        if (Math.abs(travelled) >= SWIPE) turn(index + (travelled < 0 ? 1 : -1));
      }}
      // As tall as Owala's banner: 650px on a desktop, a little over a screen's width on a phone.
      className="relative h-[560px] touch-pan-y overflow-hidden bg-ink select-none md:h-[650px]"
    >
      {slides.map((slide, at) => {
        const scene = scenes[slide.scene];
        const shown = at === index;
        return (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={format(hero.slide, { index: at + 1, total: count })}
            // A slide that is not on show takes no clicks and no keyboard focus.
            inert={!shown}
            className={cn("absolute inset-0 transition-opacity duration-700", shown ? "opacity-100" : "opacity-0")}
          >
            {slide.picture ? (
              <img src={slide.picture} alt="" className="absolute inset-0 size-full object-cover" />
            ) : (
              <>
                <div className={cn("absolute inset-0", scene.wall)} />
                <div className={cn("absolute inset-x-0 bottom-0 h-[19%] shadow-[0_-1px_0_rgba(255,255,255,0.12)]", scene.table)} />
              </>
            )}
            {/* The headline is white, as on Owala's banners: this shade keeps it readable on any scene. */}
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.32)_0%,rgba(0,0,0,0.12)_45%,rgba(0,0,0,0)_70%)]" />

            <div className={cn(homeContainer, "relative flex h-full flex-col md:flex-row md:items-center")}>
              <div className="relative z-10 shrink-0 pt-12 text-white md:w-[560px] md:max-w-[52%] md:pt-0 md:pb-[6%]">
                <h2 className="text-[34px] leading-[0.95] font-black tracking-[-0.34px] text-balance drop-shadow-sm md:text-[60px] md:leading-[0.93] md:tracking-[-0.6px]">
                  {slide.title}
                </h2>
                <p className="mt-3 text-lg leading-snug font-bold text-balance drop-shadow-sm md:mt-4 md:text-[22px]">
                  {slide.text}
                </p>
                <Link
                  href={slide.href}
                  draggable={false}
                  className={cn(
                    "mt-5 inline-flex h-[52px] items-center rounded-full px-8 text-lg font-bold transition-opacity hover:opacity-90 md:mt-6 md:h-[60px] md:text-xl",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                    buttons[slide.button],
                  )}
                >
                  {slide.cta}
                </Link>
              </div>

              {/* The photos are squares with the bottle in their middle: they overlap until the bottles stand side by side on the table. */}
              {!slide.picture && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-[4.5%] flex items-end justify-center [--s:62vw] sm:[--s:320px] md:right-[2%] md:left-auto md:justify-end md:[--s:min(36vw,470px)]"
                >
                  {slide.photos.map((photo, place) => (
                    <img
                      key={photo}
                      src={imageUrl(photo, 470, { still: true })}
                      srcSet={imageSrcSet(photo, 470, { still: true })}
                      alt=""
                      draggable={false}
                      loading={at === 0 ? undefined : "lazy"}
                      className={cn(
                        "size-[var(--s)] max-w-none shrink-0 object-contain drop-shadow-[0_14px_14px_rgba(0,0,0,0.28)]",
                        "mx-[calc(var(--s)*-0.345)]",
                        // A phone has room for three; the outer two join from `sm` up.
                        (place === 0 || place === slide.photos.length - 1) && slide.photos.length > 3 && "hidden sm:block",
                      )}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-2 z-20 flex items-center justify-center gap-1 text-white">
          {slides.map((slide, at) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => turn(at)}
              aria-label={format(hero.slide, { index: at + 1, total: count })}
              aria-current={at === index ? "true" : undefined}
              className="grid size-7 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className={cn("size-2.5 rounded-full bg-white transition-opacity", at !== index && "opacity-45")} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPlaying(!playing)}
            aria-label={playing ? hero.pause : hero.play}
            className="ml-1 grid size-7 cursor-pointer place-items-center rounded-full opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
          >
            {playing ? <Pause aria-hidden className="size-3.5" /> : <Play aria-hidden className="size-3.5" />}
          </button>
        </div>
      )}
    </section>
  );
}
