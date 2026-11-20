import { cn } from "@/lib/cn";

/**
 * The shop's name, set the way Owala sets its own: lowercase and heavy. Plain text in the site's font —
 * the logo of owalalife.com is Owala's, this one is ours. `className` gives it its size.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("leading-none font-extrabold whitespace-nowrap text-ink", className)}>
      owala <span className="font-light text-steel">space</span>
    </span>
  );
}
