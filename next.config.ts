import type { NextConfig } from "next";

/**
 * What searching school documents needs at run time. Next.js cannot see these
 * files in the code, because they are opened by name.
 */
const DOCUMENT_MODEL = [
  "./.model/*",
  "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
  "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["onnxruntime-web"],
  outputFileTracingIncludes: {
    "/api/**": DOCUMENT_MODEL,
    "/admin/ai/documents": DOCUMENT_MODEL,
  },
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    serverActions: {
      // The most Vercel accepts. Bigger files go straight to the storage.
      bodySizeLimit: "4.5mb",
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
