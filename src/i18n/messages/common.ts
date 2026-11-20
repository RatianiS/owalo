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
    "last-chance": "ბოლო შანსი",
    all: "ყველა პროდუქტი",
  },
  // One line per model, by product handle, in our own words.
  taglines: {
    freesip: "ორიგინალი FreeSip — დალიე საწრუპით ან პირდაპირ.",
    "freesip-sway": "FreeSip სატარებელი სახელურით, მანქანის ჭიქის სადგამზე მორგებული.",
    "freesip-twist": "FreeSip ხრახნიანი თავსახურით — გაზიანი სასმელებისთვისაც.",
    "freesip-tumbler": "თამბლერი გვერდითა სახელურით და FreeSip თავსახურით.",
    "smoothsip-slider": "თერმოჭიქა გასაწევი სახურავით — ყავისა და ჩაისთვის.",
    "smoothsip-slider-with-handle": "SmoothSip Slider სახელურით — ყავისა და ჩაისთვის.",
    smoothsip: "თერმოჭიქა ცხელი და ცივი სასმელებისთვის.",
    "kids-freesip": "FreeSip ბავშვებისთვის — პატარა ზომით.",
    "kids-tumbler": "ბავშვის ჭიქა საწრუპით.",
    "holiday-collection": "სადღესასწაულო კოლექცია.",
    "disney-princess-collection": "Disney-ს პრინცესების კოლექცია.",
  },
  units: { ml: "მლ" },
  price: { from: "{price}-დან" },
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
  optionValues: {
    "stainless steel": "უჟანგავი ფოლადი",
    ceramic: "კერამიკა",
    plastic: "პლასტმასი",
    handle: "სახელურით",
    "no handle": "სახელურის გარეშე",
  },
  footer: {
    categories: "კატეგორიები",
    models: "მოდელები",
    contact: "კონტაქტი",
    messenger: "მოგვწერე Messenger-ში",
    note: "ფასები მითითებულია ლარში. Owala, FreeSip და SmoothSip მათი მფლობელების სავაჭრო ნიშნებია.",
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
    "last-chance": "Last Chance",
    all: "Shop All",
  },
  taglines: {
    freesip: "The original FreeSip — sip through the straw or swig from the spout.",
    "freesip-sway": "FreeSip with a carry handle and a base that fits cup holders.",
    "freesip-twist": "FreeSip with a twist-off lid — fine with fizzy drinks too.",
    "freesip-tumbler": "A tumbler with a side handle and the FreeSip lid.",
    "smoothsip-slider": "An insulated mug with a slider lid — for coffee and tea.",
    "smoothsip-slider-with-handle": "The SmoothSip Slider with a handle — for coffee and tea.",
    smoothsip: "An insulated mug for hot and cold drinks.",
    "kids-freesip": "FreeSip for kids — in a smaller size.",
    "kids-tumbler": "A kids' cup with a straw.",
    "holiday-collection": "The holiday collection.",
    "disney-princess-collection": "The Disney Princess collection.",
  },
  units: { ml: "ml" },
  price: { from: "from {price}" },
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
    handle: "Handle",
    "no handle": "No Handle",
  },
  footer: {
    categories: "Categories",
    models: "Models",
    contact: "Contact",
    messenger: "Message us on Messenger",
    note: "Prices are in Georgian lari (GEL). Owala, FreeSip and SmoothSip are trademarks of their respective owners.",
  },
  notFound: {
    title: "Page not found",
    text: "The link may be out of date, or the address was mistyped.",
    productTitle: "This product is no longer in the catalogue",
    productText: "The model may have been discontinued, or the link is out of date. See what the catalogue has now.",
    back: "Back to the catalogue",
  },
};
