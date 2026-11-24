/**
 * Whether the shop takes orders on the site.
 *
 * While it does not, the site is a catalogue: there is no cart and no order form, and POST /api/orders turns
 * every order away. A visitor picks a product and shows the shop its photo or sends its code — every product
 * page and card offers the code to copy, and a line above the header says how it works.
 *
 * Nothing of the cart is gone from the code: `true` brings all of it back.
 */
export const ORDERS_OPEN: boolean = false;
