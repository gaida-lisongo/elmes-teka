import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Scripts Node (CommonJS) de génération des médias du guide et des visuels marketing
  {
    files: ["scripts/guide/**/*.js", "marketing/sources/gabarits/**/*.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Skills tiers installés via `npx skills` (scripts non maintenus par le projet)
    ".claude/**",
  ]),
]);

export default eslintConfig;
