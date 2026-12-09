import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Usa el alias @/* definido en tsconfig.json
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
    // next-intl importa "next/server" sin extensión, que Node no resuelve como ESM: que lo
    // procese Vite.
    server: { deps: { inline: ["next-intl"] } },
  },
});
