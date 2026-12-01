"use client";

import { setShowSoldOut } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { focusRing } from "./styles";
import { ErrorNote } from "./ui";
import { useAction } from "./use-action";

/**
 * The shop's switch for what is out of stock: on, it stays on the site with the mark "ამოწურულია"; off, the
 * site does not show it at all. It takes effect at once; the page is drawn again with what the database then says.
 */
export function SoldOutSwitch({ show }: { show: boolean }) {
  const { pending, error, run } = useAction();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold">{show ? "ჩანს, წარწერით „ამოწურულია“" : "საიტზე არ ჩანს"}</p>
          <p className="text-sm text-slate">
            {show ? "რაც მარაგში არ არის, საიტზე რჩება, ოღონდ შეკვეთა არ შეიძლება." : "რაც მარაგში არ არის, საიტიდან ქრება და თავისით ბრუნდება, როცა ისევ გამოჩნდება."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={show}
          aria-label="საიტზე ჩანდეს ის, რაც მარაგში არ არის"
          disabled={pending}
          onClick={() => run(() => setShowSoldOut(!show))}
          className={cn(
            "relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50",
            // One colour or the other, never both: two backgrounds on one element would be a toss-up.
            show ? "bg-ink" : "bg-steel/40",
            focusRing,
          )}
        >
          <span aria-hidden className={cn("inline-block size-6 rounded-full bg-white shadow transition-transform", show ? "translate-x-7" : "translate-x-1")} />
        </button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
