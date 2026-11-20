"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Selection } from "@/lib/catalog";
import { ORDER_LIMITS, lineKey } from "@/lib/order-types";

/** A line of the cart. Holds what it needs to be shown; the server re-prices everything when the order is placed. */
export type CartItem = {
  handle: string;
  sku: string;
  /** Model name as Owala writes it, e.g. "FreeSip® Sway". */
  title: string;
  /** Every option of the variant, colour included: `{ Color: "Denim", Size: "24oz" }`. */
  options: Selection;
  /** Main photo: a path for `imageUrl()`. */
  image: string;
  /** Price of one piece in lari when it was added. */
  gel: number;
  quantity: number;
};

type Cart = {
  items: CartItem[];
  /** False until the saved cart has been read from the browser; show counts and totals only once it is true. */
  ready: boolean;
  /** Pieces in the cart, all lines together. */
  count: number;
  totalGel: number;
  /** Adds pieces of a variant, on top of what the cart already holds of it. */
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (handle: string, sku: string, quantity: number) => void;
  remove: (handle: string, sku: string) => void;
  clear: () => void;
  /** Whether the cart panel is showing. */
  isOpen: boolean;
  open: () => void;
  close: () => void;
};

const STORAGE_KEY = "owala-space:cart:v1";

const CartContext = createContext<Cart | null>(null);

const clampQuantity = (quantity: number) => Math.min(ORDER_LIMITS.maxQuantity, Math.max(1, Math.round(quantity)));

function isCartItem(value: unknown): value is CartItem {
  const item = value as CartItem;
  return (
    !!item &&
    typeof item.handle === "string" &&
    typeof item.sku === "string" &&
    typeof item.title === "string" &&
    typeof item.image === "string" &&
    typeof item.gel === "number" &&
    typeof item.quantity === "number" &&
    !!item.options &&
    typeof item.options === "object"
  );
}

function readSavedCart(): CartItem[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved
      .filter(isCartItem)
      .slice(0, ORDER_LIMITS.maxLines)
      .map((item) => ({ ...item, quantity: clampQuantity(item.quantity) }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // The saved cart is only known in the browser, so it is read after the first render.
  useEffect(() => {
    setItems(readSavedCart());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Private mode or a full disk: the cart still works for this visit.
    }
  }, [items, ready]);

  // The shop's other tabs share the saved cart. Without following their changes, the tab that saves last
  // would drop what was added in the others — and a cart already ordered in one tab could be ordered again.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      // A null key means the whole storage was cleared.
      if (event.key === STORAGE_KEY || event.key === null) setItems(readSavedCart());
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  const add = useCallback<Cart["add"]>((item, quantity = 1) => {
    setItems((current) => {
      const key = lineKey(item.handle, item.sku);
      const existing = current.find((line) => lineKey(line.handle, line.sku) === key);
      if (existing) {
        return current.map((line) =>
          line === existing ? { ...line, ...item, quantity: clampQuantity(line.quantity + quantity) } : line,
        );
      }
      if (current.length >= ORDER_LIMITS.maxLines) return current;
      return [...current, { ...item, quantity: clampQuantity(quantity) }];
    });
  }, []);

  const setQuantity = useCallback<Cart["setQuantity"]>((handle, sku, quantity) => {
    const key = lineKey(handle, sku);
    setItems((current) =>
      current.map((line) => (lineKey(line.handle, line.sku) === key ? { ...line, quantity: clampQuantity(quantity) } : line)),
    );
  }, []);

  const remove = useCallback<Cart["remove"]>((handle, sku) => {
    const key = lineKey(handle, sku);
    setItems((current) => current.filter((line) => lineKey(line.handle, line.sku) !== key));
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const cart = useMemo<Cart>(
    () => ({
      items,
      ready,
      count: items.reduce((sum, line) => sum + line.quantity, 0),
      totalGel: items.reduce((sum, line) => sum + line.gel * line.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
      isOpen,
      open,
      close,
    }),
    [items, ready, add, setQuantity, remove, clear, isOpen, open, close],
  );

  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function useCart(): Cart {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart must be used inside <CartProvider>");
  return cart;
}
