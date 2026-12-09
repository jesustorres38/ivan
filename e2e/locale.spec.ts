import { expect, test } from "@playwright/test";

// Rutas /es y /en: el idioma va siempre en la URL. Sin él, se elige con la cookie NEXT_LOCALE o,
// en la primera visita, con el idioma del navegador; si no es español ni inglés, español. Con
// sesión, manda el idioma del perfil (ver también settings.spec.ts).

test.describe("navegador en inglés", () => {
  test.use({ locale: "en-US" });

  test("la primera visita se abre en inglés", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/en\/login$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { level: 1, name: "Sign in to your ring" }),
    ).toBeVisible();
  });

  test("una ruta protegida sin sesión lleva al login en inglés", async ({
    page,
  }) => {
    await page.goto("/clients");

    await expect(page).toHaveURL(/\/en\/login$/);
  });

  test("se puede abrir en español con /es aunque el navegador esté en inglés", async ({
    page,
  }) => {
    await page.goto("/es/login");

    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(
      page.getByRole("heading", { name: "Inicia sesión en tu cuadrilátero" }),
    ).toBeVisible();

    // Y lo recuerda: un enlace sin idioma (p. ej. el de una invitación) sigue en español
    await page.goto("/login");
    await expect(page).toHaveURL(/\/es\/login$/);
  });

  // Contra Supabase local, con una cuenta del seed. Tras iniciar sesión manda el idioma guardado
  // en el perfil, no el del navegador: Marta lo tiene en español.
  test("al iniciar sesión pasa al idioma de su perfil", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("marta@ivanbcn.test");
    await page
      .getByLabel("Password", { exact: true })
      .fill("ivanbcn-local-1234");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/es\/clients$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });
});

test.describe("perfil en inglés", () => {
  // Sara (del seed) tiene el inglés en su perfil; el navegador está en español.
  test("al iniciar sesión pasa a inglés", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill("sara@ivanbcn.test");
    await page
      .getByLabel("Contraseña", { exact: true })
      .fill("ivanbcn-local-1234");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/en\/home$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("navegador en otro idioma", () => {
  test.use({ locale: "fr-FR" });

  test("la primera visita se abre en español", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/es\/login$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });
});
