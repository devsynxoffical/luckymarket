import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import nextPlugin from "@next/eslint-plugin-next";

const browserGlobals = Object.fromEntries(
  ["window", "document", "navigator", "localStorage", "location", "fetch", "console", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "URL", "URLSearchParams", "FileReader", "Image", "Blob", "MediaRecorder", "io", "requestAnimationFrame", "Intl", "Date", "JSON", "Math", "Promise", "Number", "String", "Array", "Object", "Boolean", "Error", "history", "matchMedia", "HTMLElement", "Event", "crypto", "alert", "confirm"].map((name) => [name, "readonly"]),
);

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/.next/**", "**/dist/**", "data/**", "backups/**", "playwright-report/**", "test-results/**", "**/next-env.d.ts", "packages/db/drizzle/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      "@typescript-eslint/no-explicit-any": "warn",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "prefer-const": "error",
      eqeqeq: ["error", "smart"],
    },
  },
  {
    files: ["apps/dashboard/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks, "@next/next": nextPlugin },
    rules: { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn", "@next/next/no-img-element": "warn" },
  },
  {
    // The web chat page is plain browser JavaScript without a build step.
    files: ["apps/bot/public/**/*.js"],
    languageOptions: { sourceType: "script", globals: browserGlobals },
    rules: { "@typescript-eslint/no-unused-vars": "off", "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }], "@typescript-eslint/no-this-alias": "off" },
  },
  {
    files: ["**/*.cjs", "**/*.config.{js,mjs,ts}"],
    languageOptions: { globals: { process: "readonly", module: "writable", require: "readonly", __dirname: "readonly" } },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
);
