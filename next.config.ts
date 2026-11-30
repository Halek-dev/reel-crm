import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // libSQL ships a native binary; keep it out of the server bundle.
  serverExternalPackages: ["@libsql/client", "libsql"],
  // Keep the dev-only badge away from the sidebar's Sign out button.
  devIndicators: { position: "bottom-right" },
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
