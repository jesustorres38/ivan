// Solo para borrar los clientes de prueba al terminar. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Crear y editar cliente como Marta, del seed (supabase/seed.sql). Necesita Supabase local.

const suffix = Date.now();
const name = `Elena E2E ${suffix}`;
const email = `elena-${suffix}@ivanbcn.test`;

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("marta@ivanbcn.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clients$/);
});

test.afterAll(async () => {
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  await admin.from("clients").delete().like("name", `% E2E ${suffix}%`);
});

test.describe.configure({ mode: "serial" });

test("el entrenador crea un cliente y lo ve en su detalle y en la lista", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Nuevo cliente" }).click();
  await expect(page).toHaveURL(/\/clients\/new$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Nuevo cliente" }),
  ).toBeVisible();

  // Sin nombre no se envía
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await expect(page.getByText("Escribe el nombre del cliente.")).toBeVisible();

  await page.getByLabel("Nombre completo").fill(name);
  await page.getByLabel("Correo electrónico").fill(email.toUpperCase());
  await page.getByText("Intermedio", { exact: true }).click();
  await page.getByLabel("Objetivo general").fill("Mejorar la guardia");
  await page.getByRole("button", { name: "Guardar cliente" }).click();

  // Lleva a su detalle, listo para registrar la primera sesión
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Mejorar la guardia")).toBeVisible();
  await expect(page.getByText(/^Todavía no hay sesiones/)).toBeVisible();

  await page.getByRole("link", { name: "Volver a clientes" }).click();
  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row.getByText("Intermedio · Sin sesiones")).toBeVisible();
});

test("no deja repetir el email de otro cliente suyo", async ({ page }) => {
  await page.goto("/clients/new");
  await page.getByLabel("Nombre completo").fill(`Otra E2E ${suffix}`);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByRole("button", { name: "Guardar cliente" }).click();

  await expect(
    page.getByText("Ya tienes un cliente con este correo electrónico."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/clients\/new$/);
  await expect(page.getByLabel("Nombre completo")).toHaveValue(
    `Otra E2E ${suffix}`,
  );
});

test("edita el cliente desde su detalle", async ({ page }) => {
  await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("link", { name, exact: true })
    .click();
  await page.getByRole("link", { name: "Editar perfil" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Editar cliente" }),
  ).toBeVisible();
  await expect(page.getByLabel("Correo electrónico")).toHaveValue(email);
  await expect(page.getByRole("radio", { name: "Intermedio" })).toBeChecked();

  await page.getByText("Avanzado", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cliente" }).click();

  // Vuelve al detalle, ya con el cambio
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("region", { name }).getByText("Avanzado", { exact: true }),
  ).toBeVisible();
});

test("archiva el cliente y lo reactiva", async ({ page }) => {
  const href = await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("link", { name, exact: true })
    .getAttribute("href");
  await page.goto(`${href}/edit`);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);

  await page.getByRole("button", { name: "Archivar" }).click();

  // Vuelve a la lista con el filtro de archivados, donde ha quedado el cliente
  await expect(page).toHaveURL(/\/clients\?status=archived$/);
  await expect(
    page.getByRole("button", { name: /^Archivados/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("listitem").filter({ hasText: name }),
  ).toBeVisible();

  // Por defecto ya no aparece
  await page.getByRole("button", { name: /^Activos/ }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: name }),
  ).toHaveCount(0);

  await page.goto(`${href}/edit`);
  await page.getByRole("button", { name: "Reactivar" }).click();

  await expect(page).toHaveURL(/\/clients$/);
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: name })
      .getByText("Avanzado · Sin sesiones"),
  ).toBeVisible();
});

test("un cliente de otro entrenador no se puede editar", async ({ page }) => {
  // Tomás es cliente de Leo. La página se envía en streaming, así que el código HTTP ya ha salido
  // como 200 cuando se llega a notFound(): se comprueba lo que se ve.
  await page.goto("/clients/b0000000-0000-4000-8000-000000000006/edit");

  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByLabel("Nombre completo")).toHaveCount(0);
});

test("el formulario no tiene errores de accesibilidad", async ({ page }) => {
  await page.goto("/clients/new");
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await expect(page.getByText("Escribe el nombre del cliente.")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
