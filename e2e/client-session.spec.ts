import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Detalle de una sesión para el cliente, con Lucía del seed (supabase/seed.sql). Su última
// sesión es un sparring con los tres textos y una nota de Marta. Necesita Supabase local.

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("lucia@ivanbcn.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("desde su historial, el cliente ve todos los campos de la sesión y su nota, sin poder editar", async ({
  page,
}) => {
  await page
    .getByRole("region", { name: "Tu historial" })
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(
    /\/home\/sessions\/c0000000-0000-4000-8000-000000000001$/,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Sesión" }),
  ).toBeVisible();

  const main = page.getByRole("main");
  await expect(main.getByText("Sparring", { exact: true })).toBeVisible();
  await expect(main.getByText("60 min")).toBeVisible();
  await expect(main.getByText("8 / 10")).toBeVisible();
  await expect(main.getByText("Objetivo de la sesión")).toBeVisible();
  await expect(
    main.getByText("Tres asaltos de sparring controlado"),
  ).toBeVisible();
  await expect(
    main.getByText("Baja la mano izquierda después del jab"),
  ).toBeVisible();
  await expect(
    main.getByText("Buena distancia y salida lateral"),
  ).toBeVisible();

  const note = page.getByRole("region", { name: "Nota de tu entrenador" });
  await expect(note).toContainText(
    "Muy buen sparring. La semana que viene subimos a cuatro asaltos.",
  );

  // Solo lectura: ni editar ni borrar
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Editar/ })).toHaveCount(0);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  await page.getByRole("link", { name: "Volver al inicio" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("la nota de una sesión lleva a esa sesión", async ({ page }) => {
  await page
    .getByRole("region", { name: "Notas de tu entrenador" })
    .getByRole("link", { name: /^Sesión del / })
    .first()
    .click();
  await expect(page).toHaveURL(
    /\/home\/sessions\/c0000000-0000-4000-8000-000000000001$/,
  );
});

test("una sesión sin intensidad ni textos lo dice", async ({ page }) => {
  // Sparring de hace 15 días: sin intensidad y sin "qué se está haciendo bien"
  await page.goto("/home/sessions/c0000000-0000-4000-8000-000000000005");
  await expect(page.getByText("Sin indicar")).toBeVisible();
  await expect(page.getByText("Qué se está haciendo bien")).toHaveCount(0);
});

test("la sesión de otro cliente da 404", async ({ page }) => {
  // Sesión de Javier, otro cliente de Marta
  await page.goto("/home/sessions/c0000000-0000-4000-8000-000000000007");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});
