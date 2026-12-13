// Texts of the home page, the category pages and the "all products" grid.

export const catalogKa = {
  home: {
    // Not shown; names the page for screen readers and search engines.
    title: "Owala Space — Owala-ს კატალოგი",
    // The banner the page opens with.
    hero: {
      label: "რჩეული",
      // What a screen reader says for a slide and for the dot that leads to it.
      slide: "სლაიდი {index} / {total}",
      pause: "სლაიდების შეჩერება",
      play: "სლაიდების გაგრძელება",
      shopNow: "იყიდე ახლა",
      catalogTitle: "იპოვე შენი Owala",
      catalogText: "ყველა მოდელი, ზომა და ფერი — ფასები ლარში.",
      // The title of this slide is the collection's own name.
      holidayText: "სადღესასწაულო დიზაინები უკვე კატალოგშია.",
      coffeeTitle: "ყავა და ჩაი გზაში",
      coffeeText: "SmoothSip® თერმოჭიქები ცხელი და ცივი სასმელებისთვის.",
    },
    featured: "პოპულარული მოდელები",
    // The link under that row, to everything that sells best.
    bestSellers: "ნახე ბესტსელერები",
    // The four doors under "shop by category": what one needs a bottle for.
    doors: {
      hydration: { name: "ჰიდრატაცია", text: "ბოთლები და თამბლერები წყლისთვის" },
      coffee: { name: "ყავა და ჩაი", text: "თერმოჭიქები ცხელი და ცივი სასმელისთვის" },
      bags: { name: "ჩანთები", text: "თერმოჩანთები და მხარზე გადასაკიდი ჩანთები" },
      accessories: { name: "აქსესუარები", text: "თავსახურები, საწრუპები და მოვლის საშუალებები" },
    },
    // The banner of the bags, between the categories and the grid.
    bagsTitle: "ჩანთები იმავე ფერებში, რაც ბოთლები.",
    bagsCta: "ნახე ჩანთები",
    // The second wide banner: every colour of the catalogue.
    wideTitle: "{count} ფერი. იპოვე შენი.",
    wideCta: "ნახე ყველა ფერი",
    // The blue band above the footer: what the site offers, in four short lines. The last one says how to
    // order: on the site, or — while the shop takes no orders there — by a product's code, written to the shop
    // on Instagram or Facebook.
    values: {
      colors: "{count} ფერი",
      sizes: "ზომები მილილიტრებში",
      prices: "ფასები ლარში",
      // Instagram is off the site for now (see `SOCIALS` in src/lib/shop.ts); with it: "შეკვეთა Instagram-ზე ან Facebook-ზე".
      byCode: "შეკვეთა Facebook-ზე",
      site: "შეკვეთა პირდაპირ საიტიდან",
    },
    byCategory: "აირჩიე კატეგორიით",
    allProducts: "ყველა პროდუქტი",
    seeAll: "ყველას ნახვა ({count})",
  },
  collection: {
    // "{category}" is the category's name, "{models}" what it holds: "5 მოდელი".
    metaDescription: "{category} — {models}: ზომები მილილიტრებში, ყველა ფერი და ფასები ლარში.",
    allColors: "ყველა ფერის ნახვა",
  },
  shop: {
    metaDescription: "Owala-ს ყველა მოდელი, ზომა და ფერი ერთ გვერდზე — ფასები ლარში.",
    lastChanceDescription: "Owala-ს ფერები, რომლებიც მალე აღარ იქნება — ბოლო შანსი, ფასები ლარში.",
    results: { one: "{count} შედეგი", many: "{count} შედეგი" },
    searchFor: "ძიების შედეგები: „{query}“",
    clearSearch: "ძიების გასუფთავება",
    filters: "ფილტრები",
    filterAndSort: "ფილტრი და დალაგება",
    sort: "დალაგება",
    sortFeatured: "რეკომენდებული",
    sortPriceUp: "ფასი: ზრდადობით",
    sortPriceDown: "ფასი: კლებადობით",
    category: "კატეგორია",
    allCategories: "ყველა კატეგორია",
    drinks: "სასმელი",
    allDrinks: "ნებისმიერი",
    model: "მოდელი",
    size: "ზომა",
    patterns: "პრინტები",
    // Ticked, it hides what is sold out. Kept short: it is the longest label of the filter bar.
    hideSoldOut: "მხოლოდ მარაგში",
    selected: "{count} არჩეული",
    clear: "გასუფთავება",
    clearAll: "ყველა ფილტრის მოხსნა",
    // The list of chips under the filters, and what a screen reader says for one of them: "{filter}" is "24oz · 710 მლ".
    activeFilters: "არჩეული ფილტრები",
    removeFilter: "ფილტრის მოხსნა: {filter}",
    showResults: { one: "ნახე {count} შედეგი", many: "ნახე {count} შედეგი" },
    close: "დახურვა",
    empty: "ამ პირობებით ვერაფერი მოიძებნა.",
    emptyHint: "სცადე ფილტრების მოხსნა ან სხვა საძიებო სიტყვა.",
    // Takes the search away together with the filters.
    clearEverything: "ყველაფრის გასუფთავება",
    loadMore: "მეტის ჩვენება",
    addToCart: "კალათაში დამატება",
    // What a screen reader says for a card's button and link: "{item}" is "FreeSip® 24oz · 710 მლ, Denim".
    addItem: "კალათაში დამატება: {item}",
    viewItem: "{item} — ნახვა",
  },
};

export type CatalogMessages = typeof catalogKa;

export const catalogEn: CatalogMessages = {
  home: {
    title: "Owala Space — the Owala catalogue",
    hero: {
      label: "Highlights",
      slide: "Slide {index} of {total}",
      pause: "Pause the slides",
      play: "Play the slides",
      shopNow: "Shop Now",
      catalogTitle: "Find your Owala",
      catalogText: "Every model, size and colour — priced in lari.",
      holidayText: "The holiday designs are in the catalogue.",
      coffeeTitle: "Coffee and tea to go",
      coffeeText: "SmoothSip® mugs for hot and cold drinks.",
    },
    featured: "Popular models",
    bestSellers: "See the best sellers",
    doors: {
      hydration: { name: "Hydration", text: "Bottles and tumblers for water" },
      coffee: { name: "Coffee & Tea", text: "Mugs for hot and cold drinks" },
      bags: { name: "Bags", text: "Insulated totes and crossbody bags" },
      accessories: { name: "Accessories", text: "Lids, straws and what keeps a bottle clean" },
    },
    bagsTitle: "Bags in the colours of the bottles.",
    bagsCta: "See the bags",
    wideTitle: "{count} colours. Find yours.",
    wideCta: "See every colour",
    values: {
      colors: "{count} colours",
      sizes: "Sizes in millilitres",
      prices: "Prices in lari",
      // While Instagram is off the site: "Order on Instagram or Facebook".
      byCode: "Order on Facebook",
      site: "Order right on the site",
    },
    byCategory: "Shop by category",
    allProducts: "All products",
    seeAll: "See all ({count})",
  },
  collection: {
    metaDescription: "{category} — {models}: sizes in millilitres, every colour and prices in Georgian lari.",
    allColors: "See every colour",
  },
  shop: {
    metaDescription: "Every Owala model, size and colour on one page — priced in Georgian lari.",
    lastChanceDescription: "Owala colours on their way out — a last chance to get them, priced in Georgian lari.",
    results: { one: "{count} result", many: "{count} results" },
    searchFor: "Search results for “{query}”",
    clearSearch: "Clear search",
    filters: "Filters",
    filterAndSort: "Filter and Sort",
    sort: "Sort",
    sortFeatured: "Featured",
    sortPriceUp: "Price: low to high",
    sortPriceDown: "Price: high to low",
    category: "Category",
    allCategories: "All categories",
    drinks: "Drinks",
    allDrinks: "Any",
    model: "Model",
    size: "Size",
    patterns: "Patterns",
    hideSoldOut: "In stock only",
    selected: "{count} selected",
    clear: "Clear",
    clearAll: "Clear all filters",
    activeFilters: "Active filters",
    removeFilter: "Remove filter: {filter}",
    showResults: { one: "Show {count} result", many: "Show {count} results" },
    close: "Close",
    empty: "Nothing matches these filters.",
    emptyHint: "Try removing a filter or searching for something else.",
    clearEverything: "Clear everything",
    loadMore: "Show more",
    addToCart: "Add to cart",
    addItem: "Add to cart: {item}",
    viewItem: "View {item}",
  },
};
