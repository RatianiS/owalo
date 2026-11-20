import { format, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/messages";
import { selectionText } from "@/i18n/options";
import { COLOR, MATERIAL } from "./catalog";
import { messengerChat } from "./facebook-page";
import type { MessengerOutcome, OrderLine, StoredOrder } from "./orders";
import { formatGel } from "./pricing";

// Facebook Messenger, the shop's line to its customers. A stored order goes there in two ways:
//
//  1. The customer writes first: the confirmation offers a link that opens the chat with the shop's Page, a
//     short summary of the order already typed in. This is the way that always works — and the customer's own
//     message is what allows the shop to answer.
//  2. The server tells the owner at once through Meta's Send API. Meta delivers such a message only within
//     24 hours of the owner's own last message to the Page, so this is an extra that often fails, never the plan.

const trimmed = (value: string | undefined) => value?.trim() || undefined;

/** Everything this file reads from the environment, in one place; `.env.example` explains each variable. */
function settings() {
  return {
    pageToken: trimmed(process.env.FB_PAGE_ACCESS_TOKEN),
    /** The owner as the Page knows them: a page-scoped ID. */
    ownerPsid: trimmed(process.env.FB_OWNER_PSID),
    graphVersion: trimmed(process.env.FB_GRAPH_VERSION) ?? "v27.0",
    /**
     * Unset unless the shop has a tag of its own to send under. Meta withdrew the tags for order updates in
     * April 2026, and HUMAN_AGENT is reserved for replies a person writes — never for a notice like this one.
     */
    messageTag: trimmed(process.env.FB_MESSAGE_TAG),
  };
}

/**
 * The whole link stays below this. Meta names a limit only for the `ref` of an m.me link — 2,083 characters —
 * and none for its text; staying well below that one is a precaution.
 */
const LINK_MAX_LENGTH = 1_800;

// The link's text is short on purpose: a Georgian letter takes nine characters of a URL, a Latin one takes one.
// These are the only words in it that the site's own texts don't already have.
const GREETING: Record<Locale, string> = { ka: "გამარჯობა!", en: "Hello!" };

/**
 * "2 × FreeSip® 24oz — Denim": the model, its size and the colour in Owala's own words — Latin, so cheap in a
 * URL. The material is left out; the shop has it under the order number.
 */
function linkLine(item: OrderLine): string {
  // Whatever names the bottle besides its colour: the size, and the style of a special edition.
  const kind = Object.entries(item.options)
    .filter(([name]) => name !== COLOR && name !== MATERIAL)
    .map(([, value]) => value);
  const name = [[item.title, ...kind].join(" "), item.options[COLOR]].filter(Boolean).join(" — ");
  return `${item.quantity} × ${name}`;
}

/**
 * A link that opens the shop's Messenger chat with the order typed in, in the customer's language — a greeting,
 * the order number, the items and the total; the customer only has to press Send. The address and the phone
 * number stay out of it: the shop has them under the order number. Null when the shop has no Page to write to.
 */
export function messengerLink(order: StoredOrder, locale: Locale): string | null {
  const chat = messengerChat();
  if (!chat) return null;

  const messages = getMessages(locale);
  const head = `${GREETING[locale]} ${format(messages.success.number, { number: order.number })}`;
  const total = `${messages.cart.total}: ${formatGel(order.totalGel)}`;
  const lines = order.items.map(linkLine);

  // A long order loses lines from its end until the link fits; "…" stands for what was left out.
  for (let shown = lines.length; ; shown--) {
    const listed = shown < lines.length ? [...lines.slice(0, shown), "…"] : lines;
    const text = [head, ...listed, total].join("\n");
    const url = `${chat}?text=${encodeURIComponent(text)}`;
    if (url.length < LINK_MAX_LENGTH || shown === 0) return url;
  }
}

/** Meta takes texts of up to 2,000 characters; a longer message is cut here, with room to spare. */
const PUSH_MAX_LENGTH = 1_900;

/** Meta usually answers within a second. A push that takes longer than this is given up. */
const PUSH_TIMEOUT_MS = 8_000;

const NEW_ORDER = "ახალი შეკვეთა";

/** What a customer typed, on one line: a line break in a name must not pass for a line of the message. */
const oneLine = (text: string) => text.replace(/\s+/g, " ");

/** "2 × FreeSip® — Denim (24oz · 710 მლ, უჟანგავი ფოლადი) — 430 ₾" */
function ownerLine(item: OrderLine, messages: Messages): string {
  const name = [item.title, item.options[COLOR]].filter(Boolean).join(" — ");
  const details = selectionText(item.options, messages);
  return `${item.quantity} × ${name}${details ? ` (${details})` : ""} — ${formatGel(item.lineGel)}`;
}

/** The order as the owner reads it in Messenger — in Georgian, whatever language it was placed in. */
function ownerText(order: StoredOrder): string {
  const messages = getMessages("ka");
  const { checkout } = messages;
  const { name, phone, city, address, note } = order.customer;
  const text = [
    `${NEW_ORDER} ${order.number}`,
    "",
    `${checkout.name}: ${oneLine(name)}`,
    `${checkout.phone}: ${oneLine(phone)}`,
    `${checkout.city}: ${oneLine(city)}`,
    `${checkout.address}: ${oneLine(address)}`,
    ...(note ? [`${checkout.note}: ${oneLine(note)}`] : []),
    "",
    ...order.items.map((item) => ownerLine(item, messages)),
    "",
    `${messages.cart.total}: ${formatGel(order.totalGel)}`,
  ].join("\n");

  if (text.length <= PUSH_MAX_LENGTH) return text;
  // Cut, but never through the middle of an emoji: half of one makes the text invalid.
  return `${text.slice(0, PUSH_MAX_LENGTH).replace(/[\uD800-\uDBFF]$/, "")}…`;
}

/**
 * Why a push failed, as it is noted on the order:
 *  - "window_closed": the owner's last message to the Page is more than 24 hours old. Not worth a retry.
 *  - "token_invalid": the Page access token has expired or was withdrawn.
 *  - "not_allowed": the owner has no role in the Meta app, which is still in development mode.
 *  - "error_<code>" or "error_<code>_<subcode>": any other error of Meta's, by its numbers.
 *  - "http_<status>": an answer that names no error.
 *  - "timeout", "network": no answer in time, or none at all.
 */
function failureReason(status: number, reply: unknown): string {
  const { code, error_subcode: subcode } = (reply as { error?: Record<string, unknown> } | null)?.error ?? {};
  if (typeof code !== "number") return `http_${status}`;
  if (code === 10 && (subcode === 2018278 || subcode === 2534022)) return "window_closed";
  if (code === 190) return "token_invalid";
  if (code === 200 && subcode === 2018028) return "not_allowed";
  return typeof subcode === "number" ? `error_${code}_${subcode}` : `error_${code}`;
}

/**
 * Sends the order to the owner's Messenger. Best effort: it never throws and logs nothing, it reports how it
 * went — "skipped" when the push is not set up.
 */
export async function notifyOwner(order: StoredOrder): Promise<MessengerOutcome> {
  const { pageToken, ownerPsid, graphVersion, messageTag } = settings();
  if (!pageToken || !ownerPsid) return { status: "skipped" };

  try {
    const response = await fetch(`https://graph.facebook.com/${graphVersion}/me/messages`, {
      method: "POST",
      // The token travels in a header: a URL ends up in logs and error messages, a header does not.
      headers: { Authorization: `Bearer ${pageToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: ownerPsid },
        // Within the 24 hours an update needs no tag; with a tag, Meta wants the type to say so.
        ...(messageTag ? { messaging_type: "MESSAGE_TAG", tag: messageTag } : { messaging_type: "UPDATE" }),
        message: { text: ownerText(order) },
      }),
      signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
    });
    // Read whatever the status: a body left unread keeps the connection from being used again.
    const reply: unknown = await response.json().catch(() => null);
    if (response.ok) return { status: "sent" };
    return { status: "failed", reason: failureReason(response.status, reply) };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { status: "failed", reason: timedOut ? "timeout" : "network" };
  }
}
