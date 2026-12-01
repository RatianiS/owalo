/** Joins class names, skipping the falsy ones: cn("a", open && "b") → "a b". */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
