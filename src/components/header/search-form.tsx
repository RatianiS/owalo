import { Search } from "lucide-react";
import { localePath, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { ALL, collectionPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";

type SearchFormProps = {
  locale: Locale;
  messages: Messages;
  /** Put the cursor in the field as soon as the form shows. */
  autoFocus?: boolean;
  /** Its width, and where it shows. */
  className?: string;
};

/**
 * The search field of the header. A plain GET form, so it needs no JavaScript: it opens the "all products"
 * page, which reads `q` from its address.
 */
export function SearchForm({ locale, messages, autoFocus, className }: SearchFormProps) {
  const { nav } = messages;

  return (
    <form
      action={localePath(locale, collectionPath(ALL))}
      role="search"
      className={cn(
        "flex h-11 rounded-xl border border-line bg-white transition-colors focus-within:border-ink",
        className,
      )}
    >
      {/* The outline is drawn inside the button: outside it would lie on the field's own border. */}
      <button
        type="submit"
        aria-label={nav.search}
        className="grid w-11 shrink-0 cursor-pointer place-items-center rounded-l-[11px] border-r border-line bg-mist text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
      >
        <Search aria-hidden className="size-5" />
      </button>
      <label className="flex min-w-0 flex-1">
        <span className="sr-only">{nav.search}</span>
        {/* 16px on phones: iOS zooms into a field with smaller letters. The field's border shows where the cursor is. */}
        <input
          type="search"
          name="q"
          placeholder={nav.searchPlaceholder}
          enterKeyHint="search"
          autoFocus={autoFocus}
          className="w-full min-w-0 appearance-none rounded-r-[11px] bg-transparent px-3 text-base text-ink outline-hidden placeholder:text-steel lg:text-sm"
        />
      </label>
    </form>
  );
}
