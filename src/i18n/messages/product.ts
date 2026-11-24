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
    // The button that bears a product's code: what it does, for screen readers ("{code}" is "C06171"), the
    // word beside its icon, and what it says once it has done it.
    copyCode: "კოდის კოპირება: {code}",
    copy: "კოპირება",
    codeCopied: "დაკოპირდა",
    // Under the code on a product page while the shop takes no orders on the site.
    howToOrder: "შესაკვეთად გვაჩვენე ამ პროდუქტის ფოტო ან გამოგვიგზავნე კოდი.",
    // The part of the page under the photos: what the product is, in the shop's own words.
    details: {
      about: "აღწერა",
      features: "მახასიათებლები",
      dimensions: "ზომები",
      specs: "მონაცემები",
      care: "მოვლა",
      notes: "გასათვალისწინებელი",
      faq: "ხშირი კითხვები",
      // The link to Owala's own guide, a PDF in English.
      guide: "გამოყენების ინსტრუქცია (PDF, ინგლისურად)",
      // Heads the details of the model a special edition's style is: "{model}" is "FreeSip® Sway".
      model: "{model} — მოდელის შესახებ",
      modelLink: "მოდელის გვერდი",
      height: "სიმაღლე",
      diameter: "დიამეტრი",
      width: "სიგანე",
      depth: "სიღრმე",
      length: "სიგრძე",
    },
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
    sku: "Code",
    copyCode: "Copy the code {code}",
    copy: "Copy",
    codeCopied: "Copied",
    howToOrder: "To order, show us a photo of this product or send us its code.",
    details: {
      about: "Description",
      features: "Features",
      dimensions: "Dimensions",
      specs: "Specifications",
      care: "Care",
      notes: "Good to know",
      faq: "Questions",
      guide: "Usage guide (PDF)",
      model: "About the {model}",
      modelLink: "The model's page",
      height: "Height",
      diameter: "Diameter",
      width: "Width",
      depth: "Depth",
      length: "Length",
    },
    photos: "Photos",
    photo: "Photo {index} of {total}",
    previousPhoto: "Previous photo",
    nextPhoto: "Next photo",
    related: "More models",
  },
};
