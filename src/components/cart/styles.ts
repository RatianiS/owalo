// The looks the views of the cart panel share, written once. They are the shop's own, which follow
// owalalife.com: the dark pill for the one thing to do next, a button of text alone for the way back.

/** The space to the left and right of everything in the panel; on phones, the gutter of the page behind it. */
export const gutter = "px-4 sm:px-6";

/** The outline a control gets when the keyboard reaches it. */
export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

// `leading-tight`: a long label that has to break in a narrow panel still fits the height of the pill.
const button = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-full text-center leading-tight font-bold ${focusRing} disabled:pointer-events-none disabled:opacity-60`;

export const primaryButton = `${button} h-[50px] bg-ink px-8 text-base text-white transition-opacity hover:opacity-90`;

export const quietButton = `${button} min-h-11 px-4 text-sm text-ink underline-offset-4 hover:underline`;

/** The red box an error is shown in. */
export const alertBox = "rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900";
