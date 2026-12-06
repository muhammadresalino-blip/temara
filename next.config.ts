import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Security headers required by PRD.md §11 and DEPLOYMENT.md:
 * HTTPS/HSTS, CSP, frame protection, referrer and permissions policies.
 *
 * CSP is only attached in production so local dev with HMR is not blocked.
 *
 * Strict scripts without a nonce:
 * A nonce requires dynamic rendering and is incompatible with the project's
 * PPR / Cache Components setup (see Next.js CSP guide). The App Router also
 * emits essential inline bootstrap scripts (`self.__next_f.push(...)`) on
 * statically rendered pages, which SRI does not hash. Removing
 * `'unsafe-inline'` therefore breaks rendering. We keep `'unsafe-inline'` for
 * scripts and add experimental SRI so external script files are still verified
 * by integrity hashes (defense in depth).
 *
 * A fully strict script CSP would require disabling PPR / Cache Components and
 * moving every page to dynamic rendering; that is a separate architectural
 * decision and is not made here.
 *
 * Inline styles:
 * `style-src` keeps `'unsafe-inline'` because several components (for example
 * the local-AI progress bar) use inline style attributes, which a strict
 * style-src would block.
 *
 * Local AI proof of concept:
 * The browser worker loads the Transformers.js bundle from jsDelivr and model
 * files from the Hugging Face Hub. Those origins are allow-listed explicitly;
 * no conversation data is sent to them. WebAssembly needs
 * `'wasm-unsafe-eval'`, and the runtime may spawn blob workers.
 */
const LOCAL_AI_CDN = "https://cdn.jsdelivr.net";
const MODEL_HOSTS = "https://huggingface.co https://*.huggingface.co https://*.hf.co";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
];

if (isProduction) {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  });
  securityHeaders.push({
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${LOCAL_AI_CDN}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src 'self' ${LOCAL_AI_CDN} ${MODEL_HOSTS}`,
      "worker-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  });
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Hash-based CSP that preserves static rendering (Next.js 16.2+).
    sri: {
      algorithm: "sha256",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
