import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * Loads the monorepo root .env into process.env before Next starts, so Auth.js (also in the
 * middleware) and loadConfig() from @vyro/core see the same values. Existing variables win.
 */
function loadRootEnv() {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(resolve(dir, "pnpm-workspace.yaml"))) break;
    dir = dirname(dir);
  }
  const envFile = resolve(dir, ".env");
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  // Same development default as packages/core/src/config.ts. Always set AUTH_SECRET in production.
  process.env.AUTH_SECRET ||= "dev-only-secret-change-me-please";
  process.env.AUTH_TRUST_HOST ||= "true";
}
loadRootEnv();

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@vyro/core"],
  eslint: { ignoreDuringBuilds: true },
  images: { unoptimized: true },
  webpack: (config) => {
    // @vyro/core is TypeScript source that uses ".js" import specifiers.
    config.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
