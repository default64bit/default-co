import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Phones reach the dev server by its LAN address. Allow only local interfaces,
// never a wildcard for the entire network.
function localDevOrigins() {
  const privateIPv4 = /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
  return Object.values(networkInterfaces()).flatMap((addresses) =>
    (addresses ?? [])
      .filter(({ family, address }) => family === "IPv4" && privateIPv4.test(address))
      .map(({ address }) => address),
  );
}

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.NODE_ENV === "development" ? localDevOrigins() : [],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
