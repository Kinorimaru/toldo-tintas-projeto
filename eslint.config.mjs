import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // Images can come from private R2 uploads and QR codes can be data URLs.
    rules: { "@next/next/no-img-element": "off" }
  },
  globalIgnores([
    ".next/**",
    ".vinext/**",
    ".wrangler/**",
    "dist/**",
    "node_modules/**",
    "data/**",
    "worker-configuration.d.ts"
  ])
]);
