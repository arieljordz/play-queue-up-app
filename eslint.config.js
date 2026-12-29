import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist", "test-results", "playwright-report"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ["apps/server/**", "*.js"], languageOptions: { globals: globals.node } },
  {
    files: ["apps/web/src/**"],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["apps/web/public/**", "apps/web/serviceWorker.js", "e2e/fakePlayer.js"],
    languageOptions: { globals: { ...globals.browser, ...globals.serviceworker } },
  },
  {
    // The web app and the server only meet through @pqu/shared.
    files: ["apps/**", "packages/**"],
    rules: {
      // Lets { id: _, ...rest } leave something out.
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }],
      "no-restricted-imports": [
        "error",
        { patterns: ["@pqu/web*", "@pqu/server*", "**/apps/web/**", "**/apps/server/**"] },
      ],
    },
  },
);
