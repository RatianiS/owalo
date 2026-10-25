import type { Metadata, Viewport } from "next";
import { Noto_Sans_Georgian, Outfit } from "next/font/google";
import { preconnect } from "react-dom";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const notoSansGeorgian = Noto_Sans_Georgian({
  variable: "--font-georgian",
  subsets: ["georgian"],
});

export const metadata: Metadata = {
  title: "Owala Space — Owala FreeSip და SmoothSip კატალოგი",
  description:
    "Owala FreeSip ბოთლები ცივი სასმელებისთვის და SmoothSip ჭიქები ცხელი სასმელებისთვის — ათობით ფერი, ფასები ლარში.",
};

export const viewport: Viewport = {
  themeColor: "#f7f3ec",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Product photos come from Amazon's image CDN.
  preconnect("https://m.media-amazon.com");

  return (
    <html lang="ka" className={`${outfit.variable} ${notoSansGeorgian.variable}`}>
      <body>{children}</body>
    </html>
  );
}
