import type { Accent } from "@/lib/accents";
import { toGel } from "@/lib/pricing";

/**
 * Owala FreeSip and SmoothSip colours as listed on Amazon (Owala store →
 * FreeSip / Smoothsip pages), collected on 2026-10-24 and 2026-10-25.
 *
 * Only colours sold at their regular price are listed. Colours that were
 * out of stock, or only offered by resellers at inflated prices ($44–80),
 * were left out.
 */

export type Variant = {
  /** Amazon ASIN of this exact size + colour. */
  asin: string;
  /** Colour name as shown on Amazon. */
  name: string;
  /** Amazon image id of the main product photo. */
  image: string;
  /**
   * Amazon image id of the colour swatch. Left out where Amazon's swatch is a
   * tiny bottle photo instead of a colour chip — the chip is then cut from `image`.
   */
  swatch?: string;
  /** Regular Amazon price in USD — decides the GEL price tier. */
  usd: number;
};

export type PricedVariant = Variant & { gel: number };

export type SizeOption = {
  /** Also used as the card's anchor, e.g. "#24oz" or "#smoothsip-20oz". */
  id: string;
  oz: number;
  volume: string;
  model: string;
  accent: Accent;
  /** Colour shown before the visitor picks one. */
  defaultAsin: string;
  variants: PricedVariant[];
};

type SizeSource = Omit<SizeOption, "variants"> & { variants: Variant[] };

function defineSize(size: SizeSource): SizeOption {
  return {
    ...size,
    variants: size.variants
      .map((variant) => ({ ...variant, gel: toGel(variant.usd) }))
      .sort((a, b) => a.gel - b.gel || a.name.localeCompare(b.name)),
  };
}

export type ProductLine = {
  /** Section anchor, e.g. "#smoothsip". */
  id: string;
  name: string;
  /** What the line is made for — shown as the section's badge. */
  use: "cold" | "hot";
  description: string;
  sizes: SizeOption[];
};

export const freeSipSizes: SizeOption[] = [
  defineSize({
    id: "16oz",
    oz: 16,
    volume: "473 მლ",
    model: "Owala FreeSip Kids",
    accent: "pink",
    defaultAsin: "B0GTYJ85C6",
    variants: [
      { asin: "B0CRC8MQZL", name: "Blue Citrus", image: "61l6tWizWBL", swatch: "41gvGOz2LOL", usd: 24.99 },
      { asin: "B0GTYD1C8W", name: "Butter Half", image: "51BPn+uSWPL", swatch: "21JbT4-+h3L", usd: 24.99 },
      { asin: "B0CRC73JTS", name: "Celestial Sphere", image: "61v2Gh-QzrL", swatch: "211l5DzxiJL", usd: 24.99 },
      { asin: "B0HB9ZG9MF", name: "Joshua Tree", image: "41UsI0OQtsL", swatch: "21ZCj4pDgOL", usd: 24.97 },
      { asin: "B0CRCB4FTM", name: "Misty Horizons", image: "51-1nrdaFBL", swatch: "21fXiaHfFvL", usd: 24.99 },
      { asin: "B0GVFWBFQN", name: "Out of the Blue", image: "61iMSf7snIL", swatch: "01NNeafNs2L", usd: 24.99 },
      { asin: "B0GTYJ85C6", name: "Peach of Mind", image: "51HBoqD6QJL", swatch: "21jLPWpKz0L", usd: 24.99 },
      { asin: "B0H68Z1X64", name: "Pretty Polite", image: "617l-7biRNL", swatch: "41iDKAY9BkL", usd: 27.99 },
      { asin: "B0H69KFDV4", name: "Ready, Set, Sip", image: "61G6jlmbRiL", swatch: "41J7cicqy5L", usd: 24.99 },
      { asin: "B0H694DN2K", name: "Trail On", image: "71YZ33IoPnL", swatch: "51iDlTYTbnL", usd: 27.99 },
    ],
  }),
  defineSize({
    id: "24oz",
    oz: 24,
    volume: "710 მლ",
    model: "Owala FreeSip",
    accent: "sky",
    defaultAsin: "B0GVG9DKJP",
    variants: [
      { asin: "B0C59CLN29", name: "Iced Breeze", image: "51sZg1kM+YL", swatch: "21MLNVjrQpL", usd: 29.99 },
      { asin: "B0F359FRH8", name: "Beach House", image: "51XgTjTqKaL", swatch: "01eWf4Od3aL", usd: 29.99 },
      { asin: "B0FJN3BTPV", name: "Black Cherry", image: "41ZPiDU6woL", swatch: "01yV1haOojL", usd: 29.99 },
      { asin: "B0HHPBVY8P", name: "Bold Move", image: "410yNv-4iQL", swatch: "21v2GZn+m+L", usd: 29.97 },
      { asin: "B0FDRW1T7H", name: "Cranberry Parade", image: "61Kp59cU7uL", swatch: "01sTSBxmW4L", usd: 29.99 },
      { asin: "B0FFTLNC5S", name: "Daybreak", image: "51SbWPkLSRL", swatch: "01Y6NWCx3qL", usd: 29.99 },
      { asin: "B0HB9T58LG", name: "Delectable Delights", image: "71lwrWhfOzL", swatch: "41Odn51RvBL", usd: 34.99 },
      { asin: "B0BZYCJK89", name: "Denim", image: "51VU5d5ySHL", swatch: "11Ha+gbRshL", usd: 29.99 },
      { asin: "B0C59BYVTQ", name: "Dreamy Field", image: "510o7C00w+L", swatch: "21YjqH1Jt5L", usd: 29.98 },
      { asin: "B0HD9C4QFK", name: "Fashionably Late", image: "81nCz3uGEYL", swatch: "617FOlkri5L", usd: 34.99 },
      { asin: "B0C59C39PV", name: "Foggy Tide", image: "61gGhUBk7CL", swatch: "210OJT06ZVL", usd: 29.98 },
      { asin: "B0HHBSSJPR", name: "Joshua Tree", image: "41HAPTzOnKL", swatch: "21ZCj4pDgOL", usd: 29.97 },
      { asin: "B0H693DW3F", name: "Just Ripe", image: "61R04CUWBlL", swatch: "41s2dcHoywL", usd: 34.99 },
      { asin: "B0GTYJG326", name: "Lilac You A Lot", image: "51OFNrW0f5L", swatch: "21KCMGM6bGL", usd: 29.99 },
      { asin: "B0FFTNJVQN", name: "Lost Signal", image: "51EyysIvNHL", swatch: "01trz75ePeL", usd: 29.99 },
      { asin: "B0CN2N2DCS", name: "Neo Sage", image: "61haLM-4-6L", swatch: "21+PMwO7C0L", usd: 29.99 },
      { asin: "B0FK1FDHXP", name: "Off Road", image: "41m8ejRAETL", swatch: "01gLehQxSYL", usd: 29.99 },
      { asin: "B0GVG9DKJP", name: "Out of the Blue", image: "61seDlKc61L", swatch: "01NNeafNs2L", usd: 29.99 },
      { asin: "B0FL25N8L1", name: "Peachy Keen", image: "61lw2SLxZnL", swatch: "21nFI9-xCaL", usd: 29.99 },
      { asin: "B0H9B3V6K4", name: "Plaid and Simple", image: "61Rqh32uVCL", swatch: "51VWeLdZqXL", usd: 34.99 },
      { asin: "B0FFTN5KCN", name: "Putting Green", image: "51KBfz9CrKL", swatch: "01Kq4baqQsL", usd: 29.99 },
      { asin: "B0GVGGPTWR", name: "Read My Lips", image: "61dbDmRPBrL", swatch: "01E8XhhZQsL", usd: 29.99 },
      { asin: "B085DV8T75", name: "Shy Marshmallow", image: "71mL0rwKWNL", swatch: "01rwOCP7muL", usd: 29.98 },
      { asin: "B0F34Z5PLK", name: "Strawberry Fields", image: "51u0OT9DjzL", swatch: "01xL562LAnL", usd: 29.99 },
      { asin: "B0DV1LZWG2", name: "Surfs Edge", image: "51xTGPMdgCL", swatch: "01xIEyh3zRL", usd: 29.99 },
      { asin: "B0H9B8S1L8", name: "Toile Be Home", image: "51OjniTLyHL", swatch: "51FtWp9oeeL", usd: 34.99 },
      { asin: "B085DTZQNZ", name: "Very, Very Dark", image: "718RbhzhVbL", swatch: "11-loQ4jfZL", usd: 29.97 },
      { asin: "B0CN2Q2C5C", name: "Water in the Desert", image: "519-u38XANL", swatch: "21ggOh9DBjL", usd: 29.99 },
      { asin: "B0HBB694GG", name: "Wild Whimsy", image: "71TYPkmlPeL", swatch: "51ossZrLTPL", usd: 34.99 },
      { asin: "B0H9BCHSRP", name: "Woodland Boho", image: "51cwmRT2KLL", swatch: "51ltgJMknOL", usd: 34.99 },
    ],
  }),
  defineSize({
    id: "32oz",
    oz: 32,
    volume: "946 მლ",
    model: "Owala FreeSip",
    accent: "violet",
    defaultAsin: "B0C59BVJ3N",
    variants: [
      { asin: "B0C59F7Y8J", name: "Iced Breeze", image: "51rnZpo4vRL", swatch: "21MLNVjrQpL", usd: 34.99 },
      { asin: "B0G6TSSYCL", name: "Alpine Sport", image: "41VV6KXS1TL", usd: 34.99 },
      { asin: "B0DRB5CD7P", name: "Angel Food Cake", image: "41nuxQ7q+UL", usd: 34.99 },
      { asin: "B0F354MWSL", name: "Beach House", image: "51miPeMOOVL", swatch: "01eWf4Od3aL", usd: 34.99 },
      { asin: "B0FK1LF5PM", name: "Black Cherry", image: "412ZpfmQZWL", swatch: "01yV1haOojL", usd: 34.99 },
      { asin: "B0HBB44FS6", name: "Bold Move", image: "61WaYc1lqjL", swatch: "21v2GZn+m+L", usd: 34.97 },
      { asin: "B09SJRBMP3", name: "Boneyard", image: "512Fp3ju12L", swatch: "214yk5Nbc2L", usd: 34.99 },
      { asin: "B0FDRZNGP1", name: "Crown Jewel", image: "61nJGPHZcmL", swatch: "01kes50ARCL", usd: 34.99 },
      { asin: "B0FFTNNXQD", name: "Daybreak", image: "5160FyObm2L", swatch: "01Y6NWCx3qL", usd: 34.99 },
      { asin: "B0BZYBSRNF", name: "Denim", image: "61k6Lw6z8jL", swatch: "11Ha+gbRshL", usd: 34.98 },
      { asin: "B0CJK1NVBS", name: "Desert Bloom", image: "619KUaDyczL", swatch: "01NVeNfooDL", usd: 34.99 },
      { asin: "B0HBB16FZM", name: "Desert Smoke", image: "417qJ6085DL", swatch: "21wT7wPs-2L", usd: 34.97 },
      { asin: "B0C59BVJ3N", name: "Dreamy Field", image: "61aqi1vhLlL", swatch: "21YjqH1Jt5L", usd: 34.99 },
      { asin: "B0HB9V827C", name: "Joshua Tree", image: "41dpk+SqOYL", swatch: "21ZCj4pDgOL", usd: 39.99 },
      { asin: "B0HB9S1PWM", name: "Just Ripe", image: "61jeUHPQ2aL", swatch: "41s2dcHoywL", usd: 39.99 },
      { asin: "B0GTYL6XRM", name: "Lilac You A Lot", image: "51uqQquN4uL", swatch: "21KCMGM6bGL", usd: 39.99 },
      { asin: "B0FFTP9BNY", name: "Lost Signal", image: "51Tu-FdiTWL", swatch: "01trz75ePeL", usd: 34.99 },
      { asin: "B0FK19911W", name: "Off Road", image: "416nzDnENFL", swatch: "01gLehQxSYL", usd: 34.99 },
      { asin: "B0GVG7LZK8", name: "Out of the Blue", image: "61kSv+9B2iL", swatch: "01NNeafNs2L", usd: 34.99 },
      { asin: "B0GHHDDWTC", name: "Peachy Keen", image: "61ih-mAf1EL", swatch: "21nFI9-xCaL", usd: 34.99 },
      { asin: "B0CJJZPTT7", name: "Peachy Rose", image: "51B1+OTV61L", swatch: "016nv5OZhOL", usd: 34.99 },
      { asin: "B0FFTL1ZFB", name: "Putting Green", image: "51jpCIJ+jKL", swatch: "01Kq4baqQsL", usd: 34.99 },
      { asin: "B0GVGNVCVS", name: "Read My Lips", image: "61YmqYwIcQL", swatch: "01E8XhhZQsL", usd: 34.99 },
      { asin: "B0H9B9366L", name: "Round We Ghost", image: "717J+rCudOL", swatch: "51MxLYoAbmL", usd: 39.99 },
      { asin: "B085DVNHHK", name: "Shy Marshmallow", image: "71XJK6bWJKL", swatch: "01rwOCP7muL", usd: 33.97 },
      { asin: "B0F353LXTF", name: "Strawberry Fields", image: "517HMfgSoKL", swatch: "01xL562LAnL", usd: 34.99 },
      { asin: "B0F5BG91XZ", name: "Summer Paradise", image: "51XRVyQ5csL", swatch: "21aOihpYNtL", usd: 39.99 },
      { asin: "B0BZYBP74R", name: "Summer Sweetness", image: "51o-DchRIhL", swatch: "21iZ5oYlifL", usd: 34.99 },
      { asin: "B0DV211S6K", name: "Surfs Edge", image: "317NZRzl1hL", swatch: "01xIEyh3zRL", usd: 34.99 },
      { asin: "B085DVHQ57", name: "Very, Very Dark", image: "71Cfld2aMpL", swatch: "11-loQ4jfZL", usd: 34.99 },
      { asin: "B0HD998TYF", name: "Woodland Boho", image: "51Syyw11ycL", swatch: "51ltgJMknOL", usd: 39.99 },
    ],
  }),
  defineSize({
    id: "40oz",
    oz: 40,
    volume: "1.18 ლ",
    model: "Owala FreeSip",
    accent: "emerald",
    defaultAsin: "B0CKTZ2PDF",
    variants: [
      { asin: "B0C59CZHH1", name: "Iced Breeze", image: "41AoTg6QAhL", swatch: "21MLNVjrQpL", usd: 39.99 },
      { asin: "B0DSWW84QJ", name: "Blue Jay", image: "51iP78rohSL", swatch: "01CyOniYg7L", usd: 39.99 },
      { asin: "B0FJ6W9KZ3", name: "Calm Waters", image: "51TD1ukRXyL", swatch: "21mi4c7b1bL", usd: 39.99 },
      { asin: "B0BZYFFLQG", name: "Denim", image: "61k6Lw6z8jL", swatch: "11Ha+gbRshL", usd: 39.98 },
      { asin: "B0C59FDKTP", name: "Dreamy Field", image: "61D-oethg0L", swatch: "21YjqH1Jt5L", usd: 39.99 },
      { asin: "B0C59CRT4M", name: "Foggy Tide", image: "71h7kSD18XL", swatch: "210OJT06ZVL", usd: 39.99 },
      { asin: "B0CKTZ2PDF", name: "Lemon Limeade", image: "51CWq8mOBEL", swatch: "21FX3mXveUL", usd: 39.99 },
      { asin: "B0C7SZSM38", name: "Neon Moon", image: "51084xwqTVL", swatch: "21mIL5NslPL", usd: 39.99 },
      { asin: "B0F7TVYTMK", name: "Night Safari", image: "61PVjZt659L", swatch: "21lW6khPvoL", usd: 39.99 },
      { asin: "B0GVG61VXQ", name: "Out of the Blue", image: "610SfkYy8yL", swatch: "01NNeafNs2L", usd: 39.99 },
      { asin: "B0GVG5LSXC", name: "Read My Lips", image: "616-u2blJPL", swatch: "01E8XhhZQsL", usd: 39.99 },
      { asin: "B0GTN7WS21", name: "Sugar High", image: "61g+9T8plJL", swatch: "21Jsvrd6MPL", usd: 39.99 },
      { asin: "B0BZY9F2F1", name: "Summer Sweetness", image: "51VMTQyYGrL", swatch: "21iZ5oYlifL", usd: 39.98 },
      { asin: "B0FJ6V6ZTQ", name: "Sunny Daze", image: "51DGKxZBXaL", swatch: "213JpOtTZsL", usd: 39.99 },
      { asin: "B0B6DCN2CJ", name: "Very, Very Dark", image: "412RsFV6FvL", swatch: "11-loQ4jfZL", usd: 39.99 },
    ],
  }),
];

// "· Ceramic" marks the ceramic-lined SmoothSip Slider, sold as a separate product on Amazon.
export const smoothSipSizes: SizeOption[] = [
  defineSize({
    id: "smoothsip-12oz",
    oz: 12,
    volume: "355 მლ",
    model: "Owala SmoothSip Slider",
    accent: "amber",
    defaultAsin: "B0DF4881NS",
    variants: [
      { asin: "B0GWCRH598", name: "Black Cherry", image: "31d+V5IHnCL", swatch: "21zZtlVDqGL", usd: 24.99 },
      { asin: "B0DF4LWR4Z", name: "Beachy Breeze", image: "51sjurNNClL", swatch: "01dRv9m7raL", usd: 24.99 },
      { asin: "B0DF4881NS", name: "Cozy Cocoa", image: "31lU5gK7kCL", swatch: "01OkkC0JHcL", usd: 24.99 },
      { asin: "B0DF4FQHYT", name: "Crochet Queen", image: "31+cYb2JpOL", swatch: "01cwfoffNfL", usd: 24.99 },
      { asin: "B0FFTN3SQS", name: "Daybreak", image: "51YNKETFuDL", swatch: "01Y6NWCx3qL", usd: 24.99 },
      { asin: "B0HB9SMTNN", name: "Desert Smoke", image: "41QEO1udbQL", swatch: "21wT7wPs-2L", usd: 24.99 },
      { asin: "B0DF4LJGV5", name: "High Dive", image: "51XtmbJTlFL", swatch: "01qzzj1vIIL", usd: 24.99 },
      { asin: "B0HBB1SM2G", name: "Joshua Tree", image: "41unhc3hlRL", swatch: "21ZCj4pDgOL", usd: 24.99 },
      { asin: "B0GWSC21MR", name: "Out of the Blue", image: "41qme465QSL", swatch: "01NNeafNs2L", usd: 29.99 },
      { asin: "B0GWS7HJP6", name: "Peachy Keen", image: "71uQJcXR0nL", swatch: "21nFI9-xCaL", usd: 24.99 },
      { asin: "B0H9B92KXJ", name: "Plaid and Simple", image: "51TYPV+HoTL", swatch: "51VWeLdZqXL", usd: 29.99 },
      { asin: "B0DF44GN8Y", name: "Pucker Up", image: "31TMiHAjqNL", swatch: "01lLsR5Zp-L", usd: 24.99 },
      { asin: "B0GWS1T2W2", name: "Read My Lips", image: "41Qu4TKBN2L", swatch: "01E8XhhZQsL", usd: 24.99 },
      { asin: "B0FFTQR1GK", name: "Strawberry Fields", image: "51yy9WS7ydL", swatch: "01xL562LAnL", usd: 24.99 },
      { asin: "B0H9B6YKV7", name: "Toile Be Home", image: "51lAFQIgB4L", swatch: "51FtWp9oeeL", usd: 29.99 },
      { asin: "B0DF472VMZ", name: "Vanilla Bean", image: "311JdFvhtVL", swatch: "115o-gRPOML", usd: 24.99 },
      { asin: "B0GTN859RF", name: "Candy Coated · Ceramic", image: "51KOc3fqjRL", swatch: "01WmEfPL2pL", usd: 29.99 },
      { asin: "B0GTN3T9ZC", name: "Very, Very Dark · Ceramic", image: "51rrXGXeccL", swatch: "11JHR7w3iQL", usd: 29.99 },
    ],
  }),
  defineSize({
    id: "smoothsip-20oz",
    oz: 20,
    volume: "591 მლ",
    model: "Owala SmoothSip Slider",
    accent: "orange",
    defaultAsin: "B0GWSDXKXC",
    variants: [
      { asin: "B0DF49W8YS", name: "Beachy Breeze", image: "41cPhXXjIXL", swatch: "01dRv9m7raL", usd: 29.97 },
      { asin: "B0GDM576DR", name: "Campfire Nights", image: "51zFuJxtTdL", swatch: "219jCYG3yqL", usd: 29.99 },
      { asin: "B0DF495Y66", name: "Cozy Cocoa", image: "51BW1JKGyEL", swatch: "01OkkC0JHcL", usd: 29.98 },
      { asin: "B0DF44VL96", name: "Crochet Queen", image: "41N187BgrpL", swatch: "01cwfoffNfL", usd: 29.98 },
      { asin: "B0FFTQ4R4X", name: "Daybreak", image: "518vyZTSwgL", swatch: "01Y6NWCx3qL", usd: 29.99 },
      { asin: "B0HBB7C72L", name: "Desert Smoke", image: "61Rma0cpmrL", swatch: "21wT7wPs-2L", usd: 29.99 },
      { asin: "B0DF3M7V3T", name: "High Dive", image: "51lIWfW-cmL", swatch: "01qzzj1vIIL", usd: 29.98 },
      { asin: "B0HB9ZRXC9", name: "Joshua Tree", image: "418F7HFD0YL", swatch: "21ZCj4pDgOL", usd: 29.99 },
      { asin: "B0GWS9QB2X", name: "Out of the Blue", image: "413gSk7+LnL", swatch: "01NNeafNs2L", usd: 29.99 },
      { asin: "B0GWSDXKXC", name: "Peachy Keen", image: "61+s7xEyK0L", swatch: "21nFI9-xCaL", usd: 29.99 },
      { asin: "B0F7H86L3M", name: "Plum Perfect", image: "51To36WyemL", swatch: "21I2h7lt5YL", usd: 29.99 },
      { asin: "B0DF4D97JB", name: "Pucker Up", image: "311njq5mJyL", swatch: "01lLsR5Zp-L", usd: 29.97 },
      { asin: "B0GWSC56DR", name: "Read My Lips", image: "41-shfITTEL", swatch: "01E8XhhZQsL", usd: 29.99 },
      { asin: "B0FFTRGR33", name: "Strawberry Fields", image: "51YMmz9gu1L", swatch: "01xL562LAnL", usd: 29.99 },
      { asin: "B0GWS2QG4H", name: "Sugar High", image: "61TlyHqJR1L", swatch: "21Jsvrd6MPL", usd: 29.99 },
      { asin: "B0DF49ML4P", name: "Vanilla Bean", image: "31hrFPtXRaL", swatch: "115o-gRPOML", usd: 29.98 },
      { asin: "B0HD9G7GMQ", name: "Wild Whimsy", image: "711a025UH4L", swatch: "51ossZrLTPL", usd: 34.99 },
      { asin: "B0GTN8NKN4", name: "Candy Coated · Ceramic", image: "517MfNqpRwL", swatch: "01WmEfPL2pL", usd: 34.99 },
      { asin: "B0GTMYN73B", name: "Very, Very Dark · Ceramic", image: "61POUE6EiCL", swatch: "11JHR7w3iQL", usd: 34.99 },
    ],
  }),
  defineSize({
    id: "smoothsip-12oz-handle",
    oz: 12,
    volume: "355 მლ",
    model: "Owala SmoothSip Slider სახელურით",
    accent: "rose",
    defaultAsin: "B0FK1CT3ZL",
    variants: [
      { asin: "B0FK1F1TF4", name: "Black Cherry", image: "41A-eFaapIL", swatch: "21zZtlVDqGL", usd: 27.99 },
      { asin: "B0FK12QYJC", name: "Cozy Cocoa", image: "51XErYE4pOL", swatch: "01OkkC0JHcL", usd: 29.99 },
      { asin: "B0FFV93BKF", name: "Daybreak", image: "51dgibt0BQL", swatch: "01Y6NWCx3qL", usd: 27.99 },
      { asin: "B0HB9PQY8Y", name: "Desert Smoke", image: "41h88LG5WiL", swatch: "21wT7wPs-2L", usd: 27.99 },
      { asin: "B0FK12X61S", name: "High Dive", image: "41KQyjTfsmL", swatch: "01qzzj1vIIL", usd: 29.99 },
      { asin: "B0HB9W7HJQ", name: "Joshua Tree", image: "41RAwgZZ3vL", swatch: "21ZCj4pDgOL", usd: 27.99 },
      { asin: "B0GWS4DNYZ", name: "Out of the Blue", image: "415OpTkca2L", swatch: "01NNeafNs2L", usd: 34.98 },
      { asin: "B0FK1CT3ZL", name: "Pucker Up", image: "51onE7GpyJL", swatch: "01lLsR5Zp-L", usd: 27.99 },
      { asin: "B0GWSC9JSB", name: "Read My Lips", image: "41UMBfRI1BL", swatch: "01E8XhhZQsL", usd: 27.99 },
    ],
  }),
  defineSize({
    id: "smoothsip-24oz-handle",
    oz: 24,
    volume: "710 მლ",
    model: "Owala SmoothSip Slider სახელურით",
    accent: "red",
    defaultAsin: "B0FK11RD8S",
    variants: [
      { asin: "B0FK11RD8S", name: "Black Cherry", image: "41i+wDwFMEL", swatch: "21zZtlVDqGL", usd: 34.99 },
      { asin: "B0FK1BKK8H", name: "Cozy Cocoa", image: "51Mah2xPo+L", swatch: "01OkkC0JHcL", usd: 34.99 },
      { asin: "B0FFTPVT7D", name: "Daybreak", image: "51p-+sue+GL", swatch: "01Y6NWCx3qL", usd: 34.99 },
      { asin: "B0FK1HLPP6", name: "High Dive", image: "51zGT2W8wPL", swatch: "01qzzj1vIIL", usd: 34.99 },
      { asin: "B0HB9PLNTQ", name: "Joshua Tree", image: "41N+Bh9j35L", swatch: "21ZCj4pDgOL", usd: 34.99 },
      { asin: "B0GWS54RCD", name: "Out of the Blue", image: "414vDKhLM0L", swatch: "01NNeafNs2L", usd: 34.99 },
      { asin: "B0FK125XTM", name: "Pucker Up", image: "51UoDnErKKL", swatch: "01lLsR5Zp-L", usd: 34.99 },
      { asin: "B0GWSD4RW9", name: "Read My Lips", image: "41fVZGRbGpL", swatch: "01E8XhhZQsL", usd: 34.99 },
    ],
  }),
];

export const productLines: ProductLine[] = [
  {
    id: "freesip",
    name: "Owala FreeSip",
    use: "cold",
    description: "საწრუპიანი FreeSip თავსახური და ორმაგი იზოლაცია — სასმელი 24 საათამდე ცივი რჩება.",
    sizes: freeSipSizes,
  },
  {
    id: "smoothsip",
    name: "Owala SmoothSip",
    use: "hot",
    description:
      "გასაწევი SmoothSip Slider სახურავი არ ჟონავს და არ იღვრება, იზოლაცია კი ყავასა და ჩაის საათობით ცხლად ინახავს.",
    sizes: smoothSipSizes,
  },
];

export function findVariant(size: SizeOption, asin: string): PricedVariant {
  return size.variants.find((variant) => variant.asin === asin) ?? size.variants[0];
}

export function startingPrice(size: SizeOption): number {
  return Math.min(...size.variants.map((variant) => variant.gel));
}

/** Variants grouped by GEL price, cheapest first (variants are already sorted). */
export function groupByPrice(variants: PricedVariant[]) {
  const groups = new Map<number, PricedVariant[]>();
  for (const variant of variants) {
    groups.set(variant.gel, [...(groups.get(variant.gel) ?? []), variant]);
  }
  return [...groups].map(([gel, items]) => ({ gel, variants: items }));
}
