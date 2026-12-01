import type { Locale } from "../config";
import { cartEn, cartKa, type CartMessages } from "./cart";
import { catalogEn, catalogKa, type CatalogMessages } from "./catalog";
import { commonEn, commonKa, type CommonMessages } from "./common";
import { productEn, productKa, type ProductMessages } from "./product";

/** Every text of the site in one language. */
export type Messages = CommonMessages & CatalogMessages & ProductMessages & CartMessages;

const messages: Record<Locale, Messages> = {
  ka: { ...commonKa, ...catalogKa, ...productKa, ...cartKa },
  en: { ...commonEn, ...catalogEn, ...productEn, ...cartEn },
};

export function getMessages(locale: Locale): Messages {
  return messages[locale];
}
