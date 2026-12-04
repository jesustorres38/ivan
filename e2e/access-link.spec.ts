import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Un enlace mal formado se rechaza sin consultar Supabase, así que no hace falta la base de datos.
// Los enlaces válidos, caducados y usados se prueban contra Supabase local con F2-14 (#42).

test("un enlace no válido explica qué pasa y lleva al login, sin sesión", async ({
  page,
}) => {
  const response = await page.goto("/access/esto-no-es-un-token");

  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(
    page.getByRole("heading", { level: 1, name: "Este enlace no es válido" }),
  ).toBeVisible();
  await expect(page.getByText("Pídeselo a tu entrenador")).toBeVisible();

  await page.getByRole("link", { name: "Ir a iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("la página del enlace no tiene errores de accesibilidad", async ({
  page,
}) => {
  await page.goto("/access/esto-no-es-un-token");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
