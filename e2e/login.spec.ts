import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Estas pruebas no necesitan Supabase: sin sesión no se le hace ninguna llamada.
// El recorrido completo (login de verdad y redirección por rol) llega con F2-14 (#42).

test("sin sesión, la raíz lleva al login", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Inicia sesión en tu cuadrilátero",
    }),
  ).toBeVisible();
});

for (const path of ["/clients", "/home", "/admin"]) {
  test(`sin sesión, ${path} lleva al login`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveURL(/\/login$/);
  });
}

test("el login cabe en un móvil y se puede usar con teclado", async ({
  page,
  isMobile,
}) => {
  expect(isMobile).toBe(true);
  await page.goto("/login");

  const { contentWidth, deviceWidth } = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    deviceWidth: window.screen.width,
  }));
  expect(contentWidth).toBeLessThanOrEqual(deviceWidth);

  await page.getByLabel("Correo electrónico").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Mostrar contraseña" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByText("¿Has olvidado tu contraseña?")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeFocused();
});

test("el login no tiene errores de accesibilidad", async ({ page }) => {
  await page.goto("/login");
  // Con la ayuda desplegada, para revisar también su texto
  await page.getByText("¿Has olvidado tu contraseña?").click();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
