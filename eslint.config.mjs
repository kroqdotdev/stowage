import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    // eslint-config-next 16.4 turned on the React Compiler rules from
    // eslint-plugin-react-hooks 7. Existing effects that sync state from
    // the browser (media queries, camera, timers) trip them; keep them
    // visible as warnings until those effects are reworked on purpose.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "pb_data/**",
    "pb_migrations/**",
    "bin/**",
    // Local design references (generated mockups, not app code).
    "docs/design/**",
  ]),
]);

export default eslintConfig;
