// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Detalle, edición y borrado de una sesión, como Leo, del seed (supabase/seed.sql). Necesita
// Supabase local. Tomás no tiene sesiones en el seed y ningún otro test cuenta las suyas: cada
// test crea la suya, con una nota, y la borra al terminar.

const tomas = {
  id: "b0000000-0000-4000-8000-000000000006",
  trainerId: "a0000000-0000-4000-8000-000000000012",
};
const suffix = `E2E ${Date.now()}`;

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Una sesión de Tomás de hace dos días, con una nota. Devuelve su id. */
async function createSessionWithNote(objective: string) {
  const db = admin();
  const date = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const { data: session, error } = await db
    .from("training_sessions")
    .insert({
      client_id: tomas.id,
      trainer_id: tomas.trainerId,
      date,
      duration_min: 45,
      type: "sparring",
      intensity: 7,
      objective,
      to_improve: "Bajar la barbilla",
    })
    .select("id")
    .single();
  if (error) throw error;
  const { error: noteError } = await db.from("notes").insert({
    client_id: tomas.id,
    trainer_id: tomas.trainerId,
    session_id: session.id,
    body: `Estira antes de cada clase ${suffix}`,
  });
  if (noteError) throw noteError;
  return session.id as string;
}

/**
 * Texto visible. Con cacheComponents, las páginas por las que se ha pasado siguen en el DOM,
 * ocultas: getByText las encontraría también.
 */
function visibleText(page: Page, text: string) {
  return page.getByText(text, { exact: true }).filter({ visible: true });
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
  // Las notas se van con su sesión
  await admin()
    .from("training_sessions")
    .delete()
    .eq("client_id", tomas.id)
    .like("objective", `% ${suffix}`);
});

test("abre una sesión desde el historial, la revisa y la edita", async ({
  page,
}) => {
  const objective = `Asaltos con cambio de ritmo ${suffix}`;
  const sessionId = await createSessionWithNote(objective);
  const detailPath = `/clients/${tomas.id}/sessions/${sessionId}`;

  await page.goto(`/clients/${tomas.id}`);
  await page.getByRole("link", { name: new RegExp(objective) }).click();
  await expect(page).toHaveURL(new RegExp(`${detailPath}$`));

  await expect(
    page.getByRole("heading", { level: 1, name: "Sesión de Tomás Puig" }),
  ).toBeVisible();
  await expect(visibleText(page, "Sparring")).toBeVisible();
  await expect(visibleText(page, "45 min")).toBeVisible();
  await expect(visibleText(page, "7 / 10")).toBeVisible();
  await expect(visibleText(page, objective)).toBeVisible();
  await expect(visibleText(page, "Bajar la barbilla")).toBeVisible();
  // Sin "Qué se está haciendo bien": no se rellenó
  await expect(visibleText(page, "Qué se está haciendo bien")).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Nota visible para el cliente" })
      .getByText(`Estira antes de cada clase ${suffix}`),
  ).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  // Editar: el formulario abre con sus datos y vuelve al detalle al guardar
  await page.getByRole("link", { name: "Editar sesión" }).click();
  await expect(page).toHaveURL(new RegExp(`${detailPath}/edit$`));
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Editar sesión de Tomás Puig",
    }),
  ).toBeVisible();
  await expect(page.getByRole("radio", { name: "45 min" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Sparring" })).toBeChecked();
  await expect(page.getByLabel("Objetivo de la sesión")).toHaveValue(objective);
  // Con su nota y el interruptor encendido
  await expect(page.getByRole("switch", { name: /Añadir nota/ })).toBeChecked();
  await page
    .getByLabel("Nota para Tomás Puig")
    .fill(`Estira después de cada clase ${suffix}`);

  await visibleText(page, "60 min").click();
  await visibleText(page, "Técnica").click();
  await visibleText(page, "7").click(); // quita la intensidad
  await page.getByLabel("Qué se está haciendo bien").fill("Buen jab");
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  await expect(page).toHaveURL(new RegExp(`${detailPath}$`));
  await expect(visibleText(page, "Técnica")).toBeVisible();
  await expect(visibleText(page, "60 min")).toBeVisible();
  await expect(visibleText(page, "Sin indicar")).toBeVisible();
  await expect(visibleText(page, "Buen jab")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Nota visible para el cliente" })
      .getByText(`Estira después de cada clase ${suffix}`),
  ).toBeVisible();
  // Al volver a editarla, el formulario tiene lo guardado, no lo de la vez anterior
  await page.getByRole("link", { name: "Editar sesión" }).click();
  await expect(
    page.getByLabel("Qué se está haciendo bien").filter({ visible: true }),
  ).toHaveValue("Buen jab");
  await expect(
    page.getByLabel("Nota para Tomás Puig").filter({ visible: true }),
  ).toHaveValue(`Estira después de cada clase ${suffix}`);
});

test("registra una sesión con nota y la nota aparece en el detalle y en Notas", async ({
  page,
}) => {
  const objective = `Trabajo de saco ${suffix}`;
  const note = `Hidrátate bien ${suffix}`;

  await page.goto(`/clients/${tomas.id}`);
  await page.getByRole("link", { name: "Nueva sesión" }).click();
  await expect(page).toHaveURL(/\/sessions\/new\?from=detail$/);

  await visibleText(page, "Saco / manoplas").click();
  await page.getByLabel("Objetivo de la sesión").fill(objective);
  // El campo de la nota solo aparece al encender el interruptor, y se enfoca
  const noteField = page.getByLabel("Nota para Tomás Puig");
  await expect(noteField).toBeHidden();
  await page.getByRole("switch", { name: /Añadir nota/ }).check();
  await expect(noteField).toBeFocused();
  await noteField.fill(note);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  await page.getByRole("button", { name: "Guardar sesión" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${tomas.id}$`));

  // En Notas, como nota de la sesión de hoy
  await page.getByRole("tab", { name: /^Notas/ }).click();
  const noteItem = page
    .getByRole("tabpanel")
    .getByRole("listitem")
    .filter({ hasText: note });
  await expect(noteItem).toContainText("Sesión del");

  // Y en el detalle de la sesión
  await page.getByRole("tab", { name: /^Historial/ }).click();
  await page.getByRole("link", { name: new RegExp(objective) }).click();
  await expect(
    page
      .getByRole("region", { name: "Nota visible para el cliente" })
      .getByText(note),
  ).toBeVisible();
});

test("borra una sesión con su nota, después de confirmar", async ({ page }) => {
  const objective = `Sesión para borrar ${suffix}`;
  const sessionId = await createSessionWithNote(objective);

  await page.goto(`/clients/${tomas.id}/sessions/${sessionId}`);
  await page.getByRole("button", { name: "Borrar sesión" }).click();

  const dialog = page.getByRole("alertdialog", {
    name: "¿Borrar esta sesión?",
  });
  await expect(dialog).toContainText(
    "Se borrará para siempre, junto con su nota.",
  );

  // Cancelar no borra nada
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  await expect(visibleText(page, objective)).toBeVisible();

  await page.getByRole("button", { name: "Borrar sesión" }).click();
  await dialog.getByRole("button", { name: "Borrar", exact: true }).click();

  // Vuelve al detalle del cliente con el aviso; el parámetro se quita de la URL
  await expect(
    page.getByRole("status").filter({ hasText: "Sesión borrada." }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/clients/${tomas.id}$`));
  await expect(visibleText(page, objective)).toHaveCount(0);

  const db = admin();
  const [{ count: sessions }, { count: notes }] = await Promise.all([
    db
      .from("training_sessions")
      .select("id", { count: "exact", head: true })
      .eq("id", sessionId),
    db
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId),
  ]);
  expect(sessions).toBe(0);
  expect(notes).toBe(0);
});

test("una sesión de otro entrenador da 404", async ({ page }) => {
  // La primera sesión de Lucía, clienta de Marta. La página se envía en streaming, así que el
  // código HTTP ya ha salido como 200 cuando se llega a notFound(): se comprueba lo que se ve.
  await page.goto(
    "/clients/b0000000-0000-4000-8000-000000000001/sessions/c0000000-0000-4000-8000-000000000001",
  );

  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Editar sesión" })).toHaveCount(
    0,
  );
});
