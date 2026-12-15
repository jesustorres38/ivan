import { expect, test, type Page } from "@playwright/test";

// Rendimiento en el móvil (F5-09, #77). Lighthouse no se pasa en CI: en un runner compartido la
// puntuación de rendimiento varía demasiado. Aquí se comprueba lo que sí es estable y ya falló una
// vez: que nada salte al cargar (CLS). El aviso de instalar la app solo se pinta en el navegador;
// arriba del contenido lo empujaba (CLS ~0,25 y LCP ~3,4 s en Lighthouse). El proyecto emula un
// Pixel 7, así que el aviso sale. Usa las cuentas del seed (supabase/seed.sql).

const password = "ivanbcn-local-1234";

/** Límite de Core Web Vitals para un CLS "bueno". */
const goodCls = 0.1;

async function logIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

/**
 * Carga la página desde cero y suma todos los saltos hasta que se ve el aviso. Cuenta también los
 * marcados con hadRecentInput: Chrome lo pone al cargar tras page.goto aunque nadie haya tocado
 * la página, y sin ellos el test no veía el salto del aviso.
 */
async function layoutShiftOnLoad(page: Page, path: string) {
  await page.addInitScript(() => {
    const win = window as Window & { __cls?: number };
    win.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
      })[]) {
        win.__cls! += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(path);
  await expect(
    page.getByRole("region", { name: "Instala ivanbcn en tu móvil" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  return page.evaluate(() => (window as Window & { __cls?: number }).__cls!);
}

test("la lista de clientes no salta al cargar", async ({ page }) => {
  await logIn(page, "marta@ivanbcn.test");
  expect(await layoutShiftOnLoad(page, "/es/clients")).toBeLessThan(goodCls);
});

test("el inicio del cliente no salta al cargar", async ({ page }) => {
  await logIn(page, "lucia@ivanbcn.test");
  expect(await layoutShiftOnLoad(page, "/es/home")).toBeLessThan(goodCls);
});
