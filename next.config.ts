import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    serverActions: {
      // Admission form uploads up to 3 × 5 MB documents (+ multipart overhead).
      bodySizeLimit: "16mb",
    },
  },
  async redirects() {
    // The website editor replaced the old settings page.
    return [
      {
        source: "/admin/settings",
        destination: "/admin/website",
        permanent: false,
      },
    ];
  },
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
