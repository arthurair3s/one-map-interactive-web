import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // useFrame runs up to 165 times per second: a setState in it renders the map as many times
    // (docs/performance.md, in the docs repo). What changes frame by frame lives in a ref.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.name='useFrame'] CallExpression[callee.name=/^set[A-Z]/]",
          message: "No setState inside useFrame: it renders again on every frame. Keep it in a ref.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Full checkouts of this repo, .next and node_modules included.
    ".claude/worktrees/**",
    // Third-party decoder, minified as it comes from three.js.
    "public/draco/**",
  ]),
]);

export default eslintConfig;
