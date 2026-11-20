// The looks the catalogue's pages share — with each other and, by agreement, with the rest of the site.

/** The page's column: 1200px of content between its gutters. */
export const container = "mx-auto w-full max-w-[1264px] px-4 md:px-8";

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const pill = `inline-flex h-[50px] items-center justify-center rounded-full px-8 text-base font-bold ${focusRing}`;

/** The dark pill: the one thing to do next. */
export const primaryButton = `${pill} bg-ink text-white transition-opacity hover:opacity-90`;

/** Its quiet companion, for a way on that is not the main one. */
export const quietButton = `${pill} bg-haze text-ink transition-colors hover:bg-line`;

/** The home page's column: Owala's front page keeps 96px clear on either side of a desktop. */
export const homeContainer = "mx-auto w-full max-w-[1280px] px-4 md:px-12 lg:px-24";

/** Owala's blue pill on its front page ("Shop All"). */
export const navyButton = `inline-flex h-[54px] items-center justify-center rounded-full bg-navy px-[25px] text-base font-bold text-white transition-opacity hover:opacity-90 ${focusRing}`;

/** A text link among other text. */
export const textLink = `rounded-sm font-bold underline underline-offset-4 hover:no-underline ${focusRing}`;
