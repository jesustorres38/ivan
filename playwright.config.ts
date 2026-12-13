import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

// Los tests preparan y limpian datos con las claves de Supabase local, igual que la app. Next.js
// lee .env.local por su cuenta, pero este proceso no: se carga aquí. Las variables que ya existen
// (en CI las pone el workflow) no se sobrescriben.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Puerto propio para no chocar con `pnpm dev` (3000)
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Falla en CI si se queda un test.only olvidado
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "es-ES",
    // Sin service worker: cada contexto nuevo descargaría los archivos que guarda (~1,6 MB) y,
    // con varios workers en paralelo, el servidor local se satura. Lo prueba e2e/pwa.spec.ts.
    serviceWorkers: "block",
    trace: "on-first-retry",
  },
  projects: [{ name: "mobile-chrome", use: { ...devices["Pixel 7"] } }],
  // Los tests se ejecutan contra el build de producción.
  // En CI, el build se hace antes, en un paso propio del workflow.
  webServer: {
    command: process.env.CI
      ? `pnpm exec next start --port ${PORT}`
      : `pnpm build && pnpm exec next start --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
