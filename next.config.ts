import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // There is another package-lock.json higher up (C:\Users\SABA); pin the project root here.
  outputFileTracingRoot: __dirname,

  async headers() {
    return [
      {
        // The shop's pages are kept ready by the server itself, and it drops them the moment the admin panel
        // changes the catalogue (src/data/catalog.ts). Nobody else may keep a copy and go on showing it: left
        // to itself, Next.js lets browsers and proxies do just that ("stale-while-revalidate" for a year), and
        // a price changed in the panel would show on the site one visit late. With this, a browser asks the
        // server every time — and gets "nothing changed" in a few bytes when nothing has.
        source: "/:lang(ka|en)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
