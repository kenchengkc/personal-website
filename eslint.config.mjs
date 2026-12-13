import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      "no-restricted-imports": ["error", {
        paths: [{
          name: "next/font/google",
          message: "Use next/font/local with files in app/fonts so builds work without Google Fonts.",
        }],
      }],
    },
  },
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
