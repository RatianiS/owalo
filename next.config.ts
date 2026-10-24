import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // There is another package-lock.json higher up (C:\Users\SABA); pin the project root here.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
