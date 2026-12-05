// Solo para borrar las sesiones de prueba al terminar. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Registrar sesiones como Marta, del seed (supabase/seed.sql). Necesita Supabase local.
// Javier y Nora: Lucía no, porque client-detail.spec.ts cuenta sus sesiones.

// En orden: el borrador caduca si se guarda otra sesión del mismo cliente mientras tanto
test.describe.configure({ mode: "default" });

const suffix = Date.now();
const objective = `Guardia E2E ${suffix}`;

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
  await admin
    .from("training_sessions")
    .delete()
    .like("objective", `% E2E ${suffix}`);
});

test("desde la lista, registra una sesión en pocos toques y vuelve con un aviso", async ({
  page,
}) => {
  await page
    .getByRole("link", { name: "Nueva sesión de Javier Moreno" })
    .click();
  await expect(page).toHaveURL(/\/sessions\/new$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Nueva sesión de Javier Moreno",
    }),
  ).toBeVisible();

  // Fecha de hoy y la duración de su última sesión (60 min) ya puestas
  await expect(page.getByLabel("Fecha")).not.toHaveValue("");
  await expect(page.getByText("Última: 60 min")).toBeVisible();
  await expect(page.getByRole("radio", { name: "60 min" })).toBeChecked();

  await page.getByText("Técnica", { exact: true }).click();
  await page.getByText("6", { exact: true }).click();
  await page.getByLabel("Objetivo de la sesión").fill(objective);
  await page.getByRole("button", { name: "Guardar sesión" }).click();

  // Vuelve a la lista; el parámetro del aviso se quita de la URL
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Sesión de Javier Moreno guardada." }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/clients$/);
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "Javier Moreno" })
      .getByText("Principiante · Última: Hoy"),
  ).toBeVisible();
});

test("desde el detalle, con otra duración, vuelve al detalle con la sesión arriba", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Nora Vidal", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Historial (1)" })).toBeVisible();
  await page.getByRole("link", { name: "Nueva sesión" }).click();
  await expect(page).toHaveURL(/\/sessions\/new\?from=detail$/);

  await page.getByText("Otra", { exact: true }).click();
  await page.getByLabel("Duración en minutos").fill("75");
  await page.getByText("Sparring", { exact: true }).click();
  await page.getByLabel("Objetivo de la sesión").fill(`Sparring E2E ${suffix}`);
  await page.getByRole("button", { name: "Guardar sesión" }).click();

  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("tab", { name: "Historial (2)" })).toBeVisible();
  const first = page.getByRole("tabpanel").getByRole("listitem").first();
  await expect(first).toContainText("Sparring · 75 min");
  await expect(first).toContainText("Hoy");
  await expect(first).toContainText(`Sparring E2E ${suffix}`);
});

test("explica los errores y no tiene problemas de accesibilidad", async ({
  page,
}) => {
  await page.goto("/clients/b0000000-0000-4000-8000-000000000002/sessions/new");
  await page.getByLabel("Fecha").fill("2999-01-01");
  await page.getByRole("button", { name: "Guardar sesión" }).click();

  await expect(
    page.getByText("La fecha no puede ser posterior a hoy."),
  ).toBeVisible();
  await expect(page.getByText("Elige el tipo de sesión.")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("un cliente archivado o de otro entrenador da 404", async ({ page }) => {
  // Pablo está archivado; Sara es clienta de Leo
  for (const id of ["000000000004", "000000000005"]) {
    await page.goto(`/clients/b0000000-0000-4000-8000-${id}/sessions/new`);
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  }
});

test("funciona sin JavaScript: los valores iniciales vienen del servidor", async ({
  page,
  browser,
}) => {
  // Misma sesión que el login, en un navegador sin JavaScript
  const context = await browser.newContext({
    ...test.info().project.use,
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const noJs = await context.newPage();
  await noJs.goto("/clients/b0000000-0000-4000-8000-000000000002/sessions/new");

  await expect(noJs.getByLabel("Fecha")).not.toHaveValue("");
  await expect(noJs.getByRole("radio", { name: "60 min" })).toBeChecked();

  await noJs.getByText("Físico", { exact: true }).click();
  await noJs.getByLabel("Objetivo de la sesión").fill(`Sin JS E2E ${suffix}`);
  await noJs.getByRole("button", { name: "Guardar sesión" }).click();

  await expect(noJs).toHaveURL(/\/clients\?sessionSaved=/);
  await expect(
    noJs.getByText("Sesión de Javier Moreno guardada."),
  ).toBeVisible();
  await context.close();
});

test("lo escrito sobrevive a perder la cobertura y se borra al guardar", async ({
  page,
  context,
}) => {
  const path = "/clients/b0000000-0000-4000-8000-000000000002/sessions/new";
  const restored = page
    .getByRole("status")
    .filter({ hasText: "Hemos recuperado lo que no llegaste a guardar." });
  await page.goto(path);

  await page.getByText("Otra", { exact: true }).click();
  await page.getByLabel("Duración en minutos").fill("50");
  await page.getByText("Saco / manoplas", { exact: true }).click();
  await page.getByLabel("Objetivo de la sesión").fill(`Borrador E2E ${suffix}`);
  await expect(page.getByText("Borrador guardado")).toBeVisible();

  // Sin cobertura, guardar falla; al volver la cobertura y recargar sigue todo ahí
  await context.setOffline(true);
  await page.getByRole("button", { name: "Guardar sesión" }).click();
  await context.setOffline(false);
  await page.goto(path);

  await expect(restored).toBeVisible();
  await expect(page.getByRole("radio", { name: "Otra" })).toBeChecked();
  await expect(page.getByLabel("Duración en minutos")).toHaveValue("50");
  await expect(
    page.getByRole("radio", { name: "Saco / manoplas" }),
  ).toBeChecked();
  await expect(page.getByLabel("Objetivo de la sesión")).toHaveValue(
    `Borrador E2E ${suffix}`,
  );

  await page.getByRole("button", { name: "Guardar sesión" }).click();
  await expect(page).toHaveURL(/\/clients\?sessionSaved=|\/clients$/);

  // Ya guardada (afterAll la borra por el objetivo): el formulario vuelve a abrirse limpio
  await page.goto(path);
  await expect(page.getByLabel("Objetivo de la sesión")).toHaveValue("");
  await expect(restored).toHaveCount(0);
});
