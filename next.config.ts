import type { NextConfig } from "next";

const BACKEND = process.env.BACKEND_URL ?? "https://46-101-129-231.sslip.io";

const config: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND}/api/:path*` },
      { source: "/cache/:path*", destination: `${BACKEND}/cache/:path*` },
    ];
  },
};

export default config;
