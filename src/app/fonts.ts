import { Noto_Sans_Georgian, Outfit } from "next/font/google";

// The site's two typefaces, loaded once for both of its shells: the shop (`[lang]/layout.tsx`) and the
// admin panel (`admin/layout.tsx`).

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const notoSansGeorgian = Noto_Sans_Georgian({
  variable: "--font-georgian",
  subsets: ["georgian"],
});

/** For the `<html>` element: sets the variables that `--font-sans` in globals.css is made of. */
export const fontVariables = `${outfit.variable} ${notoSansGeorgian.variable}`;
