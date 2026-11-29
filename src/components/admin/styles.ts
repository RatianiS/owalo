// The looks the admin panel's screens share. They are the shop's own — ink pills, hairlines, white cards on
// the grey that stands behind its product photos — so that the panel reads as the same site from behind.
//
// `cn()` only joins class names: where two of them set the same property, which one wins is a matter of
// their order in the stylesheet, not of who came last. So nothing here is meant to be overridden — a look
// that comes in several widths or colours is asked for by name (`buttonClass("danger", "sm")`).

/** The page's column, as on the shop's pages. */
export const container = "mx-auto w-full max-w-[1264px] px-4 md:px-8";

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** A white sheet on the page's grey: what every block of the panel stands on. */
export const card = "rounded-2xl border border-line bg-white";

const pill = `inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-center leading-tight font-bold whitespace-nowrap ${focusRing} disabled:pointer-events-none disabled:opacity-50`;

const buttonSizes = {
  /** 36px: among other things in a row. Leave room around it for a fingertip. */
  sm: "h-9 px-3.5 text-[13px]",
  /** 44px: the size of everything a thumb presses. */
  md: "h-11 px-5 text-sm",
  /** The site's own 50px pill: the one thing a screen is there for. */
  lg: "h-[50px] px-8 text-base",
} as const;

const buttonLooks = {
  primary: "bg-ink text-white transition-opacity hover:opacity-90",
  quiet: "bg-haze text-ink transition-colors hover:bg-line",
  outline: "border border-line bg-white text-ink transition-colors hover:bg-mist",
  danger: "bg-rose-700 text-white transition-opacity hover:opacity-90",
  dangerQuiet: "bg-rose-50 text-rose-800 transition-colors hover:bg-rose-100",
  ghost: "text-ink transition-colors hover:bg-haze",
} as const;

export type ButtonLook = keyof typeof buttonLooks;
export type ButtonSize = keyof typeof buttonSizes;

/** A pill button — or a link that looks like one. `wide` makes it fill its row. */
export function buttonClass(look: ButtonLook = "quiet", size: ButtonSize = "md", wide = false): string {
  return `${pill} ${buttonSizes[size]} ${buttonLooks[look]}${wide ? " w-full" : ""}`;
}

/** A button that is all icon, 40px across. */
export const iconButton = `grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-colors hover:bg-haze ${focusRing} disabled:pointer-events-none disabled:opacity-40`;

// 16px letters everywhere: iOS zooms into a field with smaller ones.
const field =
  "block w-full min-w-0 rounded-xl border border-line bg-white text-base text-ink placeholder:text-steel focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink disabled:bg-fog disabled:text-slate";

/** A field of a form, as in the shop's order form: 48px tall. */
export const inputClass = `${field} h-12 px-4`;

/** The same field among other things in a row: 40px tall. */
export const inputSmallClass = `${field} h-10 px-3`;

export const textareaClass = `${field} min-h-24 resize-y px-4 py-3`;

/** A small mark beside a name: a status, "hidden", a discount. Its colours are the caller's. */
export const badge = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-4 font-bold whitespace-nowrap";

/** The red box an error is shown in — the shop's own. */
export const alertBox = "rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900";

/** The green one that says a thing was done. */
export const successBox = "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900";

/** A link among other text. */
export const textLink = `rounded-sm font-bold underline underline-offset-4 hover:no-underline ${focusRing}`;

/** A tick box, as the shop's filters have them — a size up, for a thumb. */
export const checkbox = `size-5 shrink-0 cursor-pointer accent-ink ${focusRing}`;
