"use client";

import { Search } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { useDisclosure } from "./disclosure";
import { SearchForm } from "./search-form";
import { container, focusRing, iconButton } from "./styles";

/** The id of the row — what the button says it controls. */
const ROW = "phone-search";

/**
 * Search below `lg`, where the header has no room for the field: a button that lets the search form down
 * as a row under the header, with the cursor already in it.
 */
export function PhoneSearch() {
  const { locale, messages } = useI18n();
  const search = useDisclosure<HTMLDivElement>();

  return (
    <div ref={search.root} className="lg:hidden">
      <button
        ref={search.button}
        type="button"
        aria-label={messages.nav.search}
        aria-expanded={search.open}
        aria-controls={ROW}
        onClick={search.toggle}
        className={cn(iconButton, focusRing, search.open ? "bg-mist" : "hover:bg-mist")}
      >
        <Search aria-hidden className="size-6" />
      </button>

      {search.open && (
        // It hangs from the header's lower edge and covers the hairline there, so it reads as one more row of the header.
        <div id={ROW} className="absolute inset-x-0 top-full animate-drop-down border-b border-line bg-white pt-1 pb-3 shadow-md">
          <div className={container}>
            <SearchForm locale={locale} messages={messages} autoFocus />
          </div>
        </div>
      )}
    </div>
  );
}
