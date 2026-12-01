// The looks the parts of the shell share — header, footer, "not found" — written once.

/** The page's column: 1200px of content between its paddings, as on owalalife.com. */
export const container = "mx-auto w-full max-w-[1264px] px-4 md:px-8";

/** Where the Tab key is: an ink outline… */
export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** …and a white one on a dark surface. */
export const focusRingOnDark = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** The site's main button: an ink pill. */
export const primaryButton =
  "inline-flex h-[50px] items-center justify-center rounded-full bg-ink px-8 text-base font-bold text-white transition-opacity hover:opacity-90";

/** A button that is all icon — the phone header's menu and search, the close of a menu. Its surface is the caller's. */
export const iconButton = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink transition-colors";
