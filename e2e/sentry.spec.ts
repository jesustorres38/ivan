import { expect, test, type Page } from "@playwright/test";

// Error de prueba de Sentry (F6-03, #81): solo lo puede lanzar el admin. Sin DSN (CI) no se envía
// nada; aquí se comprueba quién llega a lanzarlo. Usa las cuentas del seed (supabase/seed.sql).

const testErrorPath = "/es/admin/sentry-test";

async function logIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

test("sin sesión, lleva al login", async ({ page }) => {
  await page.goto(testErrorPath);
  await expect(page).toHaveURL(/\/es\/login/);
});

test("un entrenador no puede lanzarlo", async ({ page }) => {
  await logIn(page, "marta@ivanbcn.test");
  await page.goto(testErrorPath);
  await expect(page).toHaveURL(/\/es\/clients/);
});

test("el admin lo lanza y recibe un error 500", async ({ page }) => {
  await logIn(page, "admin@ivanbcn.test");
  const response = await page.request.get(testErrorPath);
  expect(response.status()).toBe(500);
});
