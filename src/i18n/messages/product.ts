// Texts of the product pages.

export const productKa = {
  product: {
    // The page's description for search engines and link previews.
    metaDescription: "Owala {title} — {sizes}, {colors}; ფასები ლარში.",
    // Names the pills that narrow the colours down to the printed ones.
    filter: "ფერების ფილტრი",
    filterAll: "ყველა",
    filterPatterns: "პრინტები",
    quantity: "რაოდენობა",
    decrease: "ნაკლები",
    increase: "მეტი",
    addToCart: "კალათაში დამატება",
    soldOutNote: "ეს ფერი ამ ზომაში ამჟამად არ არის მარაგში.",
    sku: "კოდი",
    photos: "ფოტოები",
    // A dot under the photo, and what a screen reader hears once the photo has changed.
    photo: "ფოტო {index} / {total}",
    previousPhoto: "წინა ფოტო",
    nextPhoto: "შემდეგი ფოტო",
    related: "სხვა მოდელები",
  },
};

export type ProductMessages = typeof productKa;

export const productEn: ProductMessages = {
  product: {
    metaDescription: "Owala {title} — {sizes}, {colors}; prices in Georgian lari.",
    filter: "Colour filter",
    filterAll: "All",
    filterPatterns: "Patterns",
    quantity: "Quantity",
    decrease: "Fewer",
    increase: "More",
    addToCart: "Add to cart",
    soldOutNote: "This colour is currently out of stock in this size.",
    sku: "SKU",
    photos: "Photos",
    photo: "Photo {index} of {total}",
    previousPhoto: "Previous photo",
    nextPhoto: "Next photo",
    related: "More models",
  },
};
