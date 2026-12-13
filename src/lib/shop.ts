/**
 * Whether the shop takes orders on the site.
 *
 * While it does not, the site is a catalogue: there is no cart and no order form, and POST /api/orders turns
 * every order away. A visitor picks a product and writes its code to the shop on Instagram or Facebook
 * (`SOCIALS`) — every product page and card offers the code to copy, the product page opens the two with the
 * code copied already, and a line above the header says how it works.
 *
 * Nothing of the cart is gone from the code: `true` brings all of it back.
 */
export const ORDERS_OPEN: boolean = false;

/**
 * Where a visitor writes to the shop: its pages on Instagram and on Facebook.
 *
 * `page` is the page itself, which the footer links to. `chat` is where a message to the shop is written,
 * which "write to us" opens — above the header, and on a product page with the product's code copied.
 *
 * Facebook: m.me/<the page's id> opens the conversation with the page in Messenger.
 *
 * Instagram: the page itself for now, where "Message" is one tap away. https://ig.me/m/sipspacegeorgia would
 * open the conversation at once, but Meta describes that link for professional accounts and says it is not
 * supported on instagram.com in a browser — and Instagram shows what the link does to nobody who is not
 * signed in. To be put here once somebody has tried it on the shop's account, signed in as a buyer would be.
 */
export const SOCIALS = [
  // Instagram is off the site for now (2026-12-13): the shop takes messages on Facebook only, so the line
  // above the header, the product page and the footer show Facebook alone. To bring it back, take the comment
  // marks off these lines and put back the texts that name it — each keeps its old wording in a comment beside
  // it: `notice.byCode` (common.ts), `home.values.byCode` (catalog.ts) and `product.howToOrder` (product.ts).
  // {
  //   id: "instagram",
  //   name: "Instagram",
  //   page: "https://www.instagram.com/sipspacegeorgia/",
  //   chat: "https://www.instagram.com/sipspacegeorgia/",
  // },
  {
    id: "facebook",
    name: "Facebook",
    page: "https://www.facebook.com/profile.php?id=61597450851033",
    chat: "https://m.me/61597450851033",
  },
] as const;

export type Social = (typeof SOCIALS)[number];
