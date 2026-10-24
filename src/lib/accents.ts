// Each size has its own accent colour (💗 16oz, 🩵 24oz, 💜 32oz, 💚 40oz).
// Class names are spelled out in full so Tailwind can find them.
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
} as const;

export type Accent = keyof typeof accents;

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
