import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { selectionText } from "@/i18n/options";
import { COLOR } from "@/lib/catalog";
import type { CartItem } from "./cart-provider";

/** "3 ცალი" / "1 item". */
export function pieces(count: number, messages: Messages): string {
  return format(count === 1 ? messages.cart.pieces.one : messages.cart.pieces.many, { count });
}

/**
 * A cart line in words, e.g. "FreeSip® Sway, Denim, 30oz · 887 მლ" — complete
 * enough to tell two sizes of one colour apart where there is no photo to help.
 */
export function lineName(item: CartItem, messages: Messages): string {
  return [item.title, item.options[COLOR], selectionText(item.options, messages)].filter(Boolean).join(", ");
}
