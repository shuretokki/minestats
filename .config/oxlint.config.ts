import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    "dist/**",
    "reports/**",
    ".stryker-tmp/**",
  ],
  jsPlugins: ["./oxlint-plugin.mjs"],
  options: { typeAware: true },
  overrides: [
    {
      files: ["{src,test}/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
      rules: {
        "typescript/no-unnecessary-condition": "error",
        "typescript/restrict-template-expressions": [
          "error",
          {
            allow: [],
            allowAny: false,
            allowBoolean: false,
            allowNullish: false,
            allowNumber: true,
            allowRegExp: false,
          },
        ],
        "typescript/strict-boolean-expressions": [
          "error",
          {
            allowNullableObject: false,
            allowNumber: false,
            allowString: false,
          },
        ],
        "eslint/max-lines": [
          "error",
          { max: 400, skipBlankLines: true, skipComments: true },
        ],
        "eslint/complexity": ["error", 10],
        "eslint/max-depth": ["error", 3],
        "eslint/max-params": ["error", 3],
        "eslint/max-nested-callbacks": ["error", 3],
      },
    },
    {
      files: ["src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
      rules: {
        "strict-typescript/no-angle-bracket-assertions": "error",
        "strict-typescript/prefer-result": "error",
        "typescript/consistent-type-assertions": [
          "error",
          { assertionStyle: "never" },
        ],
        "typescript/no-explicit-any": "error",
        "typescript/no-non-null-assertion": "error",
      },
    },
  ],
});
