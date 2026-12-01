// What the header's menus are told about the catalogue. The header gathers it on the server; the menus run
// in the browser and get only this — never the catalogue itself.

/** A collection as a link: a category of Owala's menu, "last chance" or "all products". */
export type MenuLink = {
  /** The collection's handle. */
  handle: string;
  /** Its name in the page's language. */
  name: string;
  /** Its page, language prefix included. */
  href: string;
};

/** A model as a menu shows it. */
export type MenuModel = {
  handle: string;
  /** Its name as Owala writes it. */
  title: string;
  /** Its product page, language prefix included. */
  href: string;
  /** Its photo: a path for `imageUrl()`. */
  image: string;
};

/** A category with its models, in the menu's order. */
export type MenuCategory = MenuLink & { models: MenuModel[] };
