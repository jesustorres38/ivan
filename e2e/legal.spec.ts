import { expect, test } from "@playwright/test";

// Política de privacidad y aviso legal (F6-05, #83): públicas, en los dos idiomas y enlazadas
// desde el login.

test("se llega a las dos desde el login, sin sesión", async ({ page }) => {
  await page.goto("/es/login");
  const legal = page.getByRole("navigation", { name: "Información legal" });

  await legal.getByRole("link", { name: "Privacidad" }).click();
  await expect(page).toHaveURL(/\/es\/privacy$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Política de privacidad" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "jesus.torres.web@outlook.com" }).first(),
  ).toHaveAttribute("href", "mailto:jesus.torres.web@outlook.com");

  await page
    .getByRole("navigation", { name: "Información legal" })
    .getByRole("link", { name: "Aviso legal" })
    .click();
  await expect(page).toHaveURL(/\/es\/legal$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Aviso legal" }),
  ).toBeVisible();
});

test("están en inglés", async ({ page }) => {
  await page.goto("/en/privacy");
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy policy" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your rights" }),
  ).toBeVisible();

  await page.goto("/en/legal");
  await expect(
    page.getByRole("heading", { level: 1, name: "Legal notice" }),
  ).toBeVisible();
});

test("sin idioma en la URL, redirige a la del idioma", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page).toHaveURL(/\/(es|en)\/privacy$/);
});
