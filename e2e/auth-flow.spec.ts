// Solo para borrar la cuenta de prueba al terminar. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

// Recorrido completo contra Supabase local, con las cuentas del seed (supabase/seed.sql).
// Necesita `pnpm supabase start` y las claves locales en el entorno (ver docs/desarrollo.md, sección "Tests").

const SEED_PASSWORD = "ivanbcn-local-1234";

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function logOut(page: Page) {
  // El entrenador y el cliente cierran sesión desde Ajustes, con el engranaje de su inicio
  if (/\/(clients|home)$/.test(new URL(page.url()).pathname)) {
    await page.getByRole("link", { name: "Ajustes" }).click();
  }
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe("alta de entrenador, login y logout", () => {
  // Email único por ejecución: se puede repetir sin reiniciar la base de datos
  const email = `e2e-${Date.now()}@ivanbcn.test`;
  const name = "Entrenadora E2E";
  const password = "una-contraseña-de-prueba";

  // Borra la cuenta creada (en cascada, su perfil y sus enlaces) para no ensuciar la base local
  test.afterAll(async () => {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await admin.auth.admin.listUsers();
    if (error) throw error;
    const user = data.users.find((candidate) => candidate.email === email);
    if (user) await admin.auth.admin.deleteUser(user.id);
  });

  test("el admin da de alta a un entrenador, que crea su contraseña, entra y sale", async ({
    page,
  }) => {
    let link = "";

    await test.step("el admin entra y da de alta al entrenador", async () => {
      await logIn(page, "admin@ivanbcn.test", SEED_PASSWORD);
      await expect(page).toHaveURL(/\/admin$/);

      await page.getByLabel("Nombre").fill(name);
      await page.getByLabel("Correo electrónico").fill(email);
      await page.getByRole("button", { name: "Crear entrenador" }).click();

      const share = page.getByRole("group", {
        name: `Enlace de alta de ${name}`,
      });
      await expect(share).toBeVisible();
      link = await share.getByLabel("Enlace").inputValue();
      expect(link).toMatch(/^http:\/\/localhost:\d+\/access\/[\w-]+$/);

      const row = page.getByRole("listitem").filter({ hasText: email });
      await expect(row.getByText("Pendiente")).toBeVisible();

      await logOut(page);
    });

    await test.step("el entrenador crea su contraseña con el enlace", async () => {
      await page.goto(link);
      await expect(
        page.getByRole("heading", { level: 1, name: `Hola, ${name}` }),
      ).toBeVisible();
      await expect(page.getByText(email)).toBeVisible();

      await page.getByLabel("Crea tu contraseña").fill(password);
      await page.getByLabel("Confirmar contraseña").fill(password);
      await page.getByRole("button", { name: "Activar mi cuenta" }).click();

      await expect(page).toHaveURL(/\/clients$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Todavía no tienes clientes" }),
      ).toBeVisible();
    });

    await test.step("al cerrar sesión ya no puede entrar sin login", async () => {
      await logOut(page);
      await page.goto("/clients");
      await expect(page).toHaveURL(/\/login$/);
    });

    await test.step("el enlace ya no vale una segunda vez", async () => {
      await page.goto(link);
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Este enlace ya se ha usado",
        }),
      ).toBeVisible();
    });

    await test.step("entra con su contraseña nueva y sale", async () => {
      await logIn(page, email, password);
      await expect(page).toHaveURL(/\/clients$/);
      await logOut(page);
    });
  });
});

test("con una contraseña incorrecta, el error no dice qué falla", async ({
  page,
}) => {
  await logIn(page, "marta@ivanbcn.test", "no-es-la-contraseña");

  await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  // Conserva el email para no tener que escribirlo otra vez
  await expect(page.getByLabel("Correo electrónico")).toHaveValue(
    "marta@ivanbcn.test",
  );
});

test("un cliente no puede entrar en la administración", async ({ page }) => {
  await logIn(page, "lucia@ivanbcn.test", SEED_PASSWORD);
  await expect(page).toHaveURL(/\/home$/);

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/home$/);
  await logOut(page);
});
