import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Lista de clientes de Marta, del seed (supabase/seed.sql): Lucía, Javier y Nora activos, y
// Pablo archivado. Necesita Supabase local, como auth-flow.spec.ts.

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("marta@ivanbcn.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clients$/);
});

// Sin los clientes que crea client-form.spec.ts, que corre a la vez
const clientNames = (page: import("@playwright/test").Page) =>
  page
    .getByRole("listitem")
    .filter({ hasNotText: "E2E" })
    .getByRole("link")
    .filter({ hasNotText: "Sesión" });

test("el entrenador ve sus clientes activos, busca y cambia a los archivados", async ({
  page,
}) => {
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes" }),
  ).toBeVisible();
  await expect(clientNames(page)).toHaveText([
    "Javier Moreno",
    "Lucía Fernández",
    "Nora Vidal",
  ]);
  // Solo los suyos: Sara y Tomás son de Leo
  await expect(page.getByText("Sara")).toHaveCount(0);

  const lucia = page.getByRole("listitem").filter({ hasText: "Lucía" });
  await expect(lucia.getByText(/Intermedio · Última: /)).toBeVisible();
  await expect(
    lucia.getByRole("link", { name: "Nueva sesión de Lucía Fernández" }),
  ).toBeVisible();

  await page.getByRole("searchbox").fill("nora");
  await expect(clientNames(page)).toHaveText(["Nora Vidal"]);

  await page.getByRole("searchbox").clear();
  await page.getByRole("button", { name: "Archivados (1)" }).click();
  await expect(clientNames(page)).toHaveText(["Pablo Serra"]);
});

test("la lista cabe en un móvil y no tiene errores de accesibilidad", async ({
  page,
}) => {
  const { contentWidth, deviceWidth } = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    deviceWidth: window.screen.width,
  }));
  expect(contentWidth).toBeLessThanOrEqual(deviceWidth);
  await expect(page.getByRole("link", { name: "Nuevo cliente" })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
