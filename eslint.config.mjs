import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@supabase/ssr",
              importNames: ["createBrowserClient"],
              message:
                "La sesión vive solo en cookies httpOnly: usa createClient de @/lib/supabase/server desde el servidor.",
            },
            {
              name: "cn",
              importNames: ["cn"],
              message:
                "Usa cn de @/lib/utils: conoce la escala tipográfica del design system (text-label-lg…).",
            },
            {
              name: "@supabase/supabase-js",
              importNames: ["createClient"],
              message:
                "Usa createClient de @/lib/supabase/server (la sesión va en cookies httpOnly) o, para operaciones de administración, createAdminClient de @/lib/supabase/admin.",
            },
            {
              name: "next/link",
              message:
                "Usa Link de @/i18n/navigation: añade el idioma (/es, /en) a la ruta.",
            },
            {
              name: "next/navigation",
              importNames: ["redirect"],
              message:
                "Usa redirectTo de @/i18n/redirect: añade el idioma (/es, /en) a la ruta.",
            },
          ],
        },
      ],
    },
  },
  // Desactiva las reglas de ESLint que chocan con Prettier. Debe ir después de las demás.
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Resultados de los tests:
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
  ]),
]);

export default eslintConfig;
