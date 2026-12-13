// Texts shared by the whole site: page titles, menu, footer, units, the names
// of the categories and of Owala's options. Colour and model names stay as
// Owala writes them.

export const commonKa = {
  meta: {
    title: "Owala Space — Owala-ს კატალოგი",
    description:
      "Owala FreeSip, Sway, Twist და Tumbler ბოთლები, SmoothSip ჭიქები ყავისა და ჩაისთვის და საბავშვო მოდელები — ყველა ზომა და ფერი, ფასები ლარში.",
  },
  nav: {
    // The header menu that opens the categories — Owala's "Drinkware +".
    drinkware: "კატალოგი",
    shopAll: "ყველა პროდუქტი",
    cart: "კალათა",
    menu: "მენიუ",
    closeMenu: "მენიუს დახურვა",
    main: "მთავარი ნავიგაცია",
    language: "ენა",
    home: "Owala Space — მთავარი",
    skip: "მთავარ შიგთავსზე გადასვლა",
    search: "ძიება",
    searchPlaceholder: "მოძებნე მოდელი ან ფერი",
    viewCategory: "{category} — ყველა მოდელი",
  },
  languages: { ka: "ქართული", en: "English" },
  // What the language switch in the header shows; the full names above are what it is called.
  languagesShort: { ka: "ქარ", en: "ENG" },
  // Owala's collections by handle. A collection without a name here keeps Owala's English one.
  categories: {
    freesip: "FreeSip® ოჯახი",
    tumblers: "თამბლერები",
    "kids-products": "საბავშვო",
    "special-edition": "Special Edition",
    bags: "ჩანთები",
    accessories: "აქსესუარები",
    "best-sellers": "ბესტსელერები",
    "last-chance": "ბოლო შანსი",
    all: "ყველა პროდუქტი",
  },
  units: { ml: "მლ", cm: "სმ", inch: "in" },
  // "was" and "now" are what a screen reader says before the two prices of a discount, which the eye tells
  // apart by the line through the old one.
  price: { from: "{price}-დან", was: "ძველი ფასი:", now: "ფასი ფასდაკლებით:" },
  stock: { soldOut: "ამოწურულია", lastChance: "ბოლო შანსი" },
  colors: { one: "{count} ფერი", many: "{count} ფერი" },
  models: { one: "{count} მოდელი", many: "{count} მოდელი" },
  // What a model is for. The short forms stand where a card has little room.
  drinks: {
    cold: "ცივი სასმელებისთვის",
    hotCold: "ცხელი და ცივი სასმელებისთვის",
    coldShort: "ცივი",
    hotColdShort: "ცხელი და ცივი",
  },
  options: {
    Size: "ზომა",
    Color: "ფერი",
    Material: "მასალა",
    Style: "სტილი",
  },
  // Owala's option values by their lower-case spelling. A value without an entry — a model's or a colour's
  // name, a fabric Owala has named itself — is shown as Owala writes it.
  optionValues: {
    "stainless steel": "უჟანგავი ფოლადი",
    ceramic: "კერამიკა",
    plastic: "პლასტმასი",
    polyester: "პოლიესტერი",
    handle: "სახელურით",
    "no handle": "სახელურის გარეშე",
    collapsible: "დასაკეცი",
    "non-collapsible": "არადასაკეცი",
    standard: "ჩვეულებრივი",
    "bottle brush": "ბოთლის ჯაგრისი",
    "replacement brush heads": "სათადარიგო თავები",
    "10 pack": "10 ცალი",
    "20 pack": "20 ცალი",
    "holiday sticker pack": "სადღესასწაულო სტიკერები",
    "mystery sticker pack": "სტიკერების სიურპრიზ-ნაკრები",
  },
  // The line above the header while the shop takes no orders on the site: how to order instead. "{instagram}"
  // and "{facebook}" are links to where the shop is written to; `on` is what each of them reads — the whole
  // word, ending and all, so that no line breaks inside it.
  notice: {
    // Instagram is off the site for now (see `SOCIALS` in src/lib/shop.ts). With it, the line read:
    // "შესაკვეთად აირჩიე პროდუქტი და მოგვწერე მისი კოდი {instagram} ან {facebook}."
    byCode: "შესაკვეთად აირჩიე პროდუქტი და მოგვწერე მისი კოდი {facebook}.",
    on: { instagram: "Instagram-ზე", facebook: "Facebook-ზე" },
  },
  footer: {
    categories: "კატეგორიები",
    models: "ბოთლები და ჭიქები",
    extras: "ჩანთები და აქსესუარები",
    help: "ინფორმაცია",
    // Heads the links to the shop's pages on Instagram and Facebook. One short word: on a phone the heading is
    // large and its column narrow, and a long word would not fit.
    contact: "კონტაქტი",
    note: "ფასები მითითებულია ლარში. Owala, FreeSip და SmoothSip მათი მფლობელების სავაჭრო ნიშნებია.",
  },
  // The page of questions about Owala's drinkware in general.
  help: {
    title: "ხშირი კითხვები",
    description: "რისგან მზადდება Owala-ს ბოთლები, რა შეიძლება ჩაისხას, როგორ ირეცხება — პასუხები ხშირ კითხვებზე.",
    lead: "მოკლე პასუხები იმაზე, რასაც Owala-ს ბოთლებსა და ჭიქებზე ყველაზე ხშირად კითხულობენ.",
    products: "კონკრეტული მოდელის ზომები, მოვლა და კითხვები მისსავე გვერდზეა.",
  },
  notFound: {
    title: "გვერდი ვერ მოიძებნა",
    text: "შესაძლოა ბმული მოძველდა ან მისამართი არასწორადაა აკრეფილი.",
    // An address under /products/ that no model answers: Owala's models and colours come and go.
    productTitle: "ეს პროდუქტი კატალოგში აღარ არის",
    productText: "შესაძლოა მოდელი გაყიდვიდან ამოიღეს ან ბმული მოძველდა. ნახე, რა არის ახლა კატალოგში.",
    back: "კატალოგში დაბრუნება",
  },
};

export type CommonMessages = typeof commonKa;

export const commonEn: CommonMessages = {
  meta: {
    title: "Owala Space — the Owala catalogue",
    description:
      "Owala FreeSip, Sway, Twist and Tumbler bottles, SmoothSip mugs for coffee and tea, and kids' models — every size and colour, priced in Georgian lari.",
  },
  nav: {
    drinkware: "Drinkware",
    shopAll: "Shop All",
    cart: "Cart",
    menu: "Menu",
    closeMenu: "Close menu",
    main: "Main navigation",
    language: "Language",
    home: "Owala Space — home",
    skip: "Skip to main content",
    search: "Search",
    searchPlaceholder: "Search a model or a colour",
    viewCategory: "{category} — all models",
  },
  languages: { ka: "ქართული", en: "English" },
  languagesShort: { ka: "ქარ", en: "ENG" },
  categories: {
    freesip: "FreeSip® Family",
    tumblers: "Tumblers",
    "kids-products": "Kids' Products",
    "special-edition": "Special Edition",
    bags: "Bags",
    accessories: "Accessories",
    "best-sellers": "Best Sellers",
    "last-chance": "Last Chance",
    all: "Shop All",
  },
  units: { ml: "ml", cm: "cm", inch: "in" },
  price: { from: "from {price}", was: "Was", now: "Now" },
  stock: { soldOut: "Sold out", lastChance: "Last chance" },
  colors: { one: "{count} colour", many: "{count} colours" },
  models: { one: "{count} model", many: "{count} models" },
  drinks: {
    cold: "For cold drinks",
    hotCold: "For hot and cold drinks",
    coldShort: "Cold",
    hotColdShort: "Hot & cold",
  },
  options: {
    Size: "Size",
    Color: "Colour",
    Material: "Material",
    Style: "Style",
  },
  optionValues: {
    "stainless steel": "Stainless Steel",
    ceramic: "Ceramic",
    plastic: "Plastic",
    polyester: "Polyester",
    handle: "Handle",
    "no handle": "No Handle",
    collapsible: "Collapsible",
    "non-collapsible": "Non-collapsible",
    standard: "Standard",
    "bottle brush": "Bottle Brush",
    "replacement brush heads": "Replacement Heads",
    "10 pack": "10 Pack",
    "20 pack": "20 Pack",
    "holiday sticker pack": "Holiday Sticker Pack",
    "mystery sticker pack": "Mystery Sticker Pack",
  },
  notice: {
    // While Instagram is off the site: "To order, pick a product and send us its code on {instagram} or {facebook}."
    byCode: "To order, pick a product and send us its code on {facebook}.",
    on: { instagram: "Instagram", facebook: "Facebook" },
  },
  footer: {
    categories: "Categories",
    models: "Bottles & Mugs",
    extras: "Bags & Accessories",
    help: "Information",
    contact: "Contact",
    note: "Prices are in Georgian lari (GEL). Owala, FreeSip and SmoothSip are trademarks of their respective owners.",
  },
  help: {
    title: "Frequently asked questions",
    description: "What Owala bottles are made of, what may go inside, how to wash them — answers to common questions.",
    lead: "Short answers to what people ask most about Owala bottles and mugs.",
    products: "A model's sizes, care and questions are on its own page.",
  },
  notFound: {
    title: "Page not found",
    text: "The link may be out of date, or the address was mistyped.",
    productTitle: "This product is no longer in the catalogue",
    productText: "The model may have been discontinued, or the link is out of date. See what the catalogue has now.",
    back: "Back to the catalogue",
  },
};
