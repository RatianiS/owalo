// Each size has its own accent colour: FreeSip 💗 16oz, 🩵 24oz, 💜 32oz, 💚 40oz;
// SmoothSip (hot drinks) gets the warm ones. Class names are spelled out in full
// so Tailwind can find them.
export const accents = {
  pink: {
    heart: "text-pink-400",
    floor: "bg-pink-300/70",
    pill: "bg-pink-50 text-pink-700",
    icon: "bg-pink-100 text-pink-600",
  },
  sky: {
    heart: "text-sky-400",
    floor: "bg-sky-300/70",
    pill: "bg-sky-50 text-sky-700",
    icon: "bg-sky-100 text-sky-600",
  },
  violet: {
    heart: "text-violet-400",
    floor: "bg-violet-300/70",
    pill: "bg-violet-50 text-violet-700",
    icon: "bg-violet-100 text-violet-600",
  },
  emerald: {
    heart: "text-emerald-400",
    floor: "bg-emerald-300/70",
    pill: "bg-emerald-50 text-emerald-700",
    icon: "bg-emerald-100 text-emerald-600",
  },
  amber: {
    heart: "text-amber-400",
    floor: "bg-amber-300/70",
    pill: "bg-amber-50 text-amber-700",
    icon: "bg-amber-100 text-amber-600",
  },
  orange: {
    heart: "text-orange-400",
    floor: "bg-orange-300/70",
    pill: "bg-orange-50 text-orange-700",
    icon: "bg-orange-100 text-orange-600",
  },
  rose: {
    heart: "text-rose-400",
    floor: "bg-rose-300/70",
    pill: "bg-rose-50 text-rose-700",
    icon: "bg-rose-100 text-rose-600",
  },
  red: {
    heart: "text-red-400",
    floor: "bg-red-300/70",
    pill: "bg-red-50 text-red-700",
    icon: "bg-red-100 text-red-600",
  },
} as const;

export type Accent = keyof typeof accents;

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
