// Solo para borrar el cliente de prueba al terminar. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

// El recorrido principal del entrenador, de principio a fin, como Marta del seed
// (supabase/seed.sql): crear un cliente, registrarle una sesión con nota desde la lista y verla
// en su historial, en Notas y en el detalle de la sesión. Corre en el viewport móvil del proyecto
// (Pixel 7, playwright.config.ts), en local y en CI. Necesita Supabase local.

const suffix = Date.now();
const name = `Bruno E2E ${suffix}`;
const objective = `Jab y desplazamiento lateral ${suffix}`;
const note = `Sombra 3 asaltos en casa ${suffix}`;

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
  // Sus sesiones y notas se van con él (on delete cascade)
  await admin.from("clients").delete().eq("name", name);
});

test("crea un cliente, le registra una sesión con nota y la ve en su historial", async ({
  page,
}) => {
  // Es el viewport de un móvil
  expect(page.viewportSize()!.width).toBeLessThan(768);

  // 1. Crear el cliente: lleva a su detalle, todavía sin sesiones ni notas
  await page.getByRole("link", { name: "Nuevo cliente" }).click();
  await page.getByLabel("Nombre completo").fill(name);
  await page.getByText("Principiante", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  const clientUrl = page.url();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Historial (0)" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Notas (0)" })).toBeVisible();

  // 2. Registrar la sesión desde la lista, con el botón de su fila (un toque)
  await page.getByRole("link", { name: "Volver a clientes" }).click();
  await page.getByRole("link", { name: `Nueva sesión de ${name}` }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: `Nueva sesión de ${name}` }),
  ).toBeVisible();
  // Fecha de hoy y, sin sesiones previas, 60 minutos ya puestos
  await expect(page.getByLabel("Fecha")).not.toHaveValue("");
  await expect(page.getByRole("radio", { name: "60 min" })).toBeChecked();

  await page.getByText("Técnica", { exact: true }).click();
  await page.getByText("7", { exact: true }).click();
  await page.getByLabel("Objetivo de la sesión").fill(objective);
  await page.getByRole("switch", { name: /Añadir nota/ }).check();
  await page.getByLabel(`Nota para ${name}`).fill(note);
  // El botón de guardar queda fijo abajo, en la zona del pulgar
  const save = page.getByRole("button", { name: "Guardar sesión" });
  await expect(save).toBeInViewport();
  await save.click();

  // Vuelve a la lista con el aviso y la última sesión de hoy
  await expect(
    page.getByRole("status").filter({ hasText: `Sesión de ${name} guardada.` }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: name })
      .getByText("Principiante · Última: Hoy"),
  ).toBeVisible();

  // 3. En el historial del cliente, la sesión arriba
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page).toHaveURL(clientUrl);
  await expect(page.getByRole("tab", { name: "Historial (1)" })).toBeVisible();
  const session = page.getByRole("tabpanel").getByRole("listitem").first();
  await expect(session).toContainText("Técnica · 60 min · Int. 7/10");
  await expect(session).toContainText("Hoy");
  await expect(session).toContainText(objective);

  // 4. En Notas, como nota de la sesión
  await page.getByRole("tab", { name: "Notas (1)" }).click();
  const noteItem = page.getByRole("tabpanel").getByRole("listitem").first();
  await expect(noteItem).toContainText(note);
  await expect(noteItem).toContainText("Sesión del");

  // 5. Y en el detalle de la sesión, con todos sus datos y la nota
  await page.getByRole("tab", { name: "Historial (1)" }).click();
  await session.getByRole("link").click();
  await expect(
    page.getByRole("heading", { level: 1, name: `Sesión de ${name}` }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Nota visible para el cliente" })
      .getByText(note),
  ).toBeVisible();
});
