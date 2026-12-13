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
    // Under the code on a product page while the shop takes no orders on the site: how to order by it. The
    // buttons it speaks of stand beside the code — Instagram and Facebook, each opened with the code copied.
    // Instagram is off the site for now (see `SOCIALS` in src/lib/shop.ts). With it, the line read:
    // "შესაკვეთად მოგვწერე ეს კოდი Instagram-ზე ან Facebook-ზე. ღილაკზე დაჭერისას კოდი კოპირდება — ჩასვი მესიჯში და გამოგვიგზავნე."
    howToOrder: "შესაკვეთად მოგვწერე ეს კოდი Facebook-ზე. Facebook-ის ღილაკზე დაჭერისას კოდი კოპირდება — ჩასვი მესიჯში და გამოგვიგზავნე.",
    // What each of those buttons is called: "{network}" is "Instagram" or "Facebook".
    writeOn: "მოგვწერე {network}-ზე",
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
    // While Instagram is off the site: "To order, send us this code on Instagram or Facebook. Either button copies
    // the code — paste it into your message."
    howToOrder: "To order, send us this code on Facebook. The Facebook button copies the code — paste it into your message.",
    writeOn: "Write to us on {network}",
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
