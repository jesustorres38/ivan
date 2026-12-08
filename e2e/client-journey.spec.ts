// Solo para limpiar los datos de prueba y comprobar que nada cambió. createAdminClient no sirve
// aquí: importa "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

// El recorrido completo del cliente, de principio a fin: Marta (supabase/seed.sql) crea un cliente
// con correo, le registra una sesión con nota y lo invita; el cliente acepta, crea su contraseña,
// ve su historial y la nota, y no puede editar nada, ni desde la app ni escribiendo directamente
// contra la API (RLS). Corre en el viewport móvil del proyecto. Necesita Supabase local.

const suffix = Date.now();
const name = `Nora Gil E2E ${suffix}`;
const email = `nora-${suffix}@ivanbcn.test`;
const password = "una-contraseña-de-prueba";
const objective = `Guardia alta y jab doble ${suffix}`;
const note = `Muy bien hoy, repite el jab doble en casa ${suffix}`;
const marta = "a0000000-0000-4000-8000-000000000011";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

test.afterAll(async () => {
  // La cuenta (en cascada, su perfil) y después la ficha, con sus sesiones, notas e invitaciones
  const { data, error } = await admin().auth.admin.listUsers();
  if (error) throw error;
  for (const user of data.users) {
    if (user.email === email) await admin().auth.admin.deleteUser(user.id);
  }
  await admin().from("clients").delete().eq("name", name);
});

test("invitación, alta y el cliente ve su historial sin poder editar", async ({
  page,
  browser,
}) => {
  // 1. Marta crea el cliente con su correo
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("marta@ivanbcn.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clients$/);

  await page.getByRole("link", { name: "Nuevo cliente" }).click();
  await page.getByLabel("Nombre completo").fill(name);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByText("Principiante", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  const clientId = page.url().split("/").pop()!;

  // 2. Le registra una sesión con nota
  await page.goto(`/clients/${clientId}/sessions/new`);
  await page.getByText("Técnica", { exact: true }).click();
  await page.getByText("7", { exact: true }).click();
  await page.getByLabel("Objetivo de la sesión").fill(objective);
  await page.getByRole("switch", { name: /Añadir nota/ }).check();
  await page.getByLabel(`Nota para ${name}`).fill(note);
  await page.getByRole("button", { name: "Guardar sesión" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: `Sesión de ${name} guardada.` }),
  ).toBeVisible();

  // 3. Lo invita desde "Acceso a la app"
  await page.goto(`/clients/${clientId}/access`);
  await page.getByRole("button", { name: "Generar invitación" }).click();
  const url = await page
    .getByRole("group", { name: `Invitación de ${name}` })
    .getByLabel("Enlace")
    .inputValue();

  // 4. El cliente abre el enlace en su móvil, sin sesión, y crea su contraseña
  const context = await browser.newContext();
  const clientPage = await context.newPage();
  await clientPage.goto(url);
  await expect(
    clientPage.getByRole("heading", { level: 1, name: `Hola, ${name}` }),
  ).toBeVisible();
  await clientPage.getByLabel("Crea tu contraseña").fill(password);
  await clientPage.getByLabel("Confirmar contraseña").fill(password);
  await clientPage.getByRole("button", { name: "Activar mi cuenta" }).click();
  await expect(clientPage).toHaveURL(/\/home$/);

  // 5. En su inicio (le saluda por el nombre de pila), la nota de Marta y la sesión
  await expect(
    clientPage.getByRole("heading", { level: 1, name: "Hola, Nora" }),
  ).toBeVisible();
  await expect(clientPage.getByText("Entrenador: Marta Ruiz")).toBeVisible();
  const notes = clientPage.getByRole("region", {
    name: "Notas de tu entrenador",
  });
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await expect(notes).toContainText(note);
  const history = clientPage.getByRole("region", { name: "Tu historial" });
  await expect(history.getByRole("listitem")).toHaveCount(1);
  await expect(history).toContainText("Técnica · 60 min · Int. 7/10");

  // 6. El detalle de la sesión, en solo lectura
  await history.getByRole("link").click();
  await expect(clientPage).toHaveURL(/\/home\/sessions\/[0-9a-f-]{36}$/);
  const sessionId = clientPage.url().split("/").pop()!;
  await expect(clientPage.getByRole("main").getByText(objective)).toBeVisible();
  await expect(
    clientPage.getByRole("region", { name: "Nota de tu entrenador" }),
  ).toContainText(note);
  await expect(clientPage.getByRole("button")).toHaveCount(0);
  await expect(clientPage.getByRole("link", { name: /Editar/ })).toHaveCount(0);

  // 7. Las pantallas del entrenador no le sirven: vuelve a su inicio
  for (const path of [
    `/clients/${clientId}`,
    `/clients/${clientId}/sessions/${sessionId}/edit`,
    `/clients/${clientId}/sessions/new`,
  ]) {
    await clientPage.goto(path);
    await expect(clientPage).toHaveURL(/\/home$/);
  }
  await context.close();

  // 8. Escribir directamente contra la API, con su sesión, tampoco: RLS lo impide
  const asClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error: signInError } = await asClient.auth.signInWithPassword({
    email,
    password,
  });
  expect(signInError).toBeNull();

  // Leer lo suyo sí puede
  const { data: own } = await asClient
    .from("training_sessions")
    .select("id")
    .eq("client_id", clientId);
  expect(own).toEqual([{ id: sessionId }]);

  // Crear: Postgres lo rechaza (42501, insufficient_privilege)
  const insertSession = await asClient.from("training_sessions").insert({
    client_id: clientId,
    trainer_id: marta,
    date: "2026-11-02",
    duration_min: 60,
    type: "sparring",
  });
  expect(insertSession.error?.code).toBe("42501");
  const insertNote = await asClient
    .from("notes")
    .insert({ client_id: clientId, trainer_id: marta, body: "Me pongo un 10" });
  expect(insertNote.error?.code).toBe("42501");

  // Editar y borrar: RLS no le deja ver ninguna fila que tocar
  const updateSession = await asClient
    .from("training_sessions")
    .update({ intensity: 10, objective: "Editado por el cliente" })
    .eq("id", sessionId)
    .select();
  expect(updateSession.data ?? []).toEqual([]);
  const updateNote = await asClient
    .from("notes")
    .update({ body: "Editado por el cliente" })
    .eq("client_id", clientId)
    .select();
  expect(updateNote.data ?? []).toEqual([]);
  const updateClient = await asClient
    .from("clients")
    .update({ name: "Editado por el cliente", level: "advanced" })
    .eq("id", clientId)
    .select();
  expect(updateClient.data ?? []).toEqual([]);
  const deleteSession = await asClient
    .from("training_sessions")
    .delete()
    .eq("id", sessionId)
    .select();
  expect(deleteSession.data ?? []).toEqual([]);
  const deleteNote = await asClient
    .from("notes")
    .delete()
    .eq("client_id", clientId)
    .select();
  expect(deleteNote.data ?? []).toEqual([]);

  // Y nada ha cambiado
  const { data: session } = await admin()
    .from("training_sessions")
    .select("intensity, objective")
    .eq("client_id", clientId);
  expect(session).toEqual([{ intensity: 7, objective }]);
  const { data: notesLeft } = await admin()
    .from("notes")
    .select("body")
    .eq("client_id", clientId);
  expect(notesLeft).toEqual([{ body: note }]);
  const { data: client } = await admin()
    .from("clients")
    .select("name, level")
    .eq("id", clientId)
    .single();
  expect(client).toEqual({ name, level: "beginner" });
});
