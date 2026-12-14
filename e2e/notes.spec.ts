// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Notas generales como Leo, del seed (supabase/seed.sql), con Tomás. Necesita Supabase local.
// session-detail.spec.ts también le añade notas: aquí solo se miran las que llevan `suffix`.

const tomas = {
  id: "b0000000-0000-4000-8000-000000000006",
  trainerId: "a0000000-0000-4000-8000-000000000012",
};
// Lucía es clienta de Marta
const lucia = "b0000000-0000-4000-8000-000000000001";
const suffix = `E2E ${Date.now()}`;

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Las notas de esta ejecución en la pestaña Notas, en el orden en que se ven. */
function ourNotes(page: Page) {
  return page
    .getByRole("tabpanel")
    .getByRole("listitem")
    .filter({ hasText: suffix });
}

/**
 * El campo de la nota. Con cacheComponents, las páginas por las que se ha pasado siguen en el
 * DOM, ocultas: sin el filtro se encontrarían también.
 */
function bodyField(page: Page) {
  return page.getByLabel("Mensaje o recomendación").filter({ visible: true });
}

async function addNote(page: Page, body: string) {
  await page.getByRole("link", { name: "Nueva nota" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${tomas.id}/notes/new$`));
  await bodyField(page).fill(body);
  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${tomas.id}\\?tab=notes$`));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("leo@ivanbcn.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clients$/);
});

test.afterAll(async () => {
  const db = admin();
  await db.from("notes").delete().like("body", `% ${suffix}`);
  await db
    .from("training_sessions")
    .delete()
    .eq("client_id", tomas.id)
    .like("objective", `% ${suffix}`);
});

test("crea, edita y borra notas generales; la más nueva sale primero", async ({
  page,
}) => {
  const first = `Estira los hombros ${suffix}`;
  const second = `Tres asaltos de sombra en casa ${suffix}`;

  await page.goto(`/clients/${tomas.id}`);
  await page.getByRole("tab", { name: /^Notas/ }).click();

  // Crear: vuelve a la pestaña Notas, con la nueva arriba
  await addNote(page, first);
  await addNote(page, second);
  await expect(ourNotes(page)).toHaveCount(2);
  await expect(ourNotes(page).first()).toContainText(second);
  await expect(ourNotes(page).first()).toContainText("Hoy");
  await expect(ourNotes(page).nth(1)).toContainText(first);

  // Editar: la tarjeta abre la nota
  await ourNotes(page).filter({ hasText: first }).getByRole("link").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Editar nota" }),
  ).toBeVisible();
  await expect(
    page.getByText("Para Tomás Puig").filter({ visible: true }),
  ).toBeVisible();
  await expect(bodyField(page)).toHaveValue(first);
  const edited = `Estira hombros y gemelos ${suffix}`;
  await bodyField(page).fill(edited);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${tomas.id}\\?tab=notes$`));
  await expect(ourNotes(page).filter({ hasText: edited })).toHaveCount(1);
  await expect(ourNotes(page).filter({ hasText: first })).toHaveCount(0);

  // Borrar: pide confirmación; Cancelar no borra
  await ourNotes(page).filter({ hasText: edited }).getByRole("link").click();
  await page.getByRole("button", { name: "Borrar nota" }).click();
  const dialog = page.getByRole("alertdialog", { name: "¿Borrar esta nota?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  await expect(bodyField(page)).toHaveValue(edited);

  await page.getByRole("button", { name: "Borrar nota" }).click();
  await dialog.getByRole("button", { name: "Borrar" }).click();

  // Vuelve a Notas con el aviso, que se quita de la URL
  await expect(
    page.getByRole("status").filter({ hasText: "Nota borrada." }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/clients/${tomas.id}\\?tab=notes$`));
  await expect(page.getByRole("tab", { name: /^Notas/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(ourNotes(page)).toHaveCount(1);
  await expect(ourNotes(page).first()).toContainText(second);
});

test("explica los errores y no tiene problemas de accesibilidad", async ({
  page,
}) => {
  await page.goto(`/clients/${tomas.id}/notes/new`);
  await expect(bodyField(page)).toBeFocused();

  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Escribe la nota." }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/notes\/new$/);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("la nota de una sesión abre su sesión y no se edita como nota general", async ({
  page,
}) => {
  const db = admin();
  const { data: session, error } = await db
    .from("training_sessions")
    .insert({
      client_id: tomas.id,
      trainer_id: tomas.trainerId,
      date: new Date().toISOString().slice(0, 10),
      duration_min: 60,
      type: "technique",
      objective: `Jab ${suffix}`,
    })
    .select("id")
    .single();
  if (error) throw error;
  const { data: note, error: noteError } = await db
    .from("notes")
    .insert({
      client_id: tomas.id,
      trainer_id: tomas.trainerId,
      session_id: session.id,
      body: `Codo pegado ${suffix}`,
    })
    .select("id")
    .single();
  if (noteError) throw noteError;

  await page.goto(`/clients/${tomas.id}?tab=notes`);
  // Solo esta: con un único worker (CI), la nota general del primer test sigue ahí
  await ourNotes(page)
    .filter({ hasText: "Codo pegado" })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/clients/${tomas.id}/sessions/${session.id}$`),
  );

  await page.goto(`/clients/${tomas.id}/notes/${note.id}/edit`);
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});

test("no se escriben notas de un cliente de otro entrenador", async ({
  page,
}) => {
  await page.goto(`/clients/${lucia}/notes/new`);
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});
