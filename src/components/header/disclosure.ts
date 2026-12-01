"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";

/**
 * Open or closed, for whatever the header opens over the page. It never outlives the page it was opened on:
 * wherever the visitor goes next — by a link, by the browser's Back — it is closed again.
 */
export function useOpenOnPage() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(pathname);

  // Only the path counts as another page. A product page rewrites its query a moment after every colour
  // picked, and that must not shut a menu the visitor has just opened.
  if (page !== pathname) {
    setPage(pathname);
    setOpen(false);
  }

  return [open, setOpen] as const;
}

/**
 * A button and the panel it opens under the header: the category menu, the phone's search row. The panel
 * closes on Escape — focus then returns to the button — and as soon as a press or the focus lands outside
 * the two, which `root` has to wrap.
 */
export function useDisclosure<Root extends HTMLElement>() {
  const [open, setOpen] = useOpenOnPage();
  const root = useRef<Root>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onLeave = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onLeave);
    document.addEventListener("focusin", onLeave);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onLeave);
      document.removeEventListener("focusin", onLeave);
    };
  }, [open, setOpen]);

  const toggle = useCallback(() => setOpen((was) => !was), [setOpen]);
  const close = useCallback(() => setOpen(false), [setOpen]);

  return { open, toggle, close, root, button };
}

/**
 * Whether a click was a plain one on a link — the visitor is leaving for another page, and the menu the link
 * was in has done its job. A click that opens the link in a new tab leaves the menu as it is.
 */
export function followsLink(event: MouseEvent<HTMLElement>): boolean {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  return event.target instanceof Element && event.target.closest("a") !== null;
}
