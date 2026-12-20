// Solo para preparar y comprobar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

// Borrado de cuentas y de sus datos (F6-05, #83): un entrenador borra a un cliente desde Editar
// cliente, y el admin borra a un entrenador con todo lo suyo. Usa un entrenador propio con dos
// clientes con cuenta en la app. Necesita Supabase local.

const stamp = Date.now();
const password = "una-contraseña-de-prueba";
const trainerName = `Entrenadora Borrar ${stamp}`;
const trainerEmail = `borrar-${stamp}@ivanbcn.test`;
const firstClientEmail = `borrar-c1-${stamp}@ivanbcn.test`;
const secondClientEmail = `borrar-c2-${stamp}@ivanbcn.test`;

let trainerId = "";
let firstClient = { id: "", userId: "" };
let secondClient = { id: "", userId: "" };

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function createAccount(
  email: string,
  role: "trainer" | "client",
  name: string,
) {
  const db = admin();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const { error: profileError } = await db
    .from("profiles")
    .insert({ id: data.user.id, role, display_name: name });
  if (profileError) throw profileError;
  return data.user.id;
}

/** Un cliente con cuenta, una sesión y una nota. */
async function createClientWithHistory(name: string, email: string) {
  const db = admin();
  const userId = await createAccount(email, "client", name);
  const { data: client, error } = await db
    .from("clients")
    .insert({ trainer_id: trainerId, name, email, user_id: userId })
    .select("id")
    .single();
  if (error) throw error;
  const { data: session, error: sessionError } = await db
    .from("training_sessions")
    .insert({
      client_id: client.id,
      trainer_id: trainerId,
      date: "2026-12-01",
      duration_min: 60,
      type: "technique",
    })
    .select("id")
    .single();
  if (sessionError) throw sessionError;
  const { error: noteError } = await db.from("notes").insert({
    client_id: client.id,
    trainer_id: trainerId,
    session_id: session.id,
    body: "Nota que se tiene que borrar",
  });
  if (noteError) throw noteError;
  return { id: client.id as string, userId };
}

async function userExists(id: string) {
  const { data } = await admin().auth.admin.getUserById(id);
  return Boolean(data.user);
}

async function countWhere(
  table: "clients" | "training_sessions" | "notes" | "profiles",
  column: string,
  value: string,
) {
  const { count, error } = await admin()
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq(column, value);
  if (error) throw error;
  return count;
}

async function logIn(page: Page, email: string, withPassword = password) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(withPassword);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  trainerId = await createAccount(trainerEmail, "trainer", trainerName);
  firstClient = await createClientWithHistory(
    `Cliente Uno ${stamp}`,
    firstClientEmail,
  );
  secondClient = await createClientWithHistory(
    `Cliente Dos ${stamp}`,
    secondClientEmail,
  );
});

// Por si un test falla a medias: no dejar cuentas de prueba
test.afterAll(async () => {
  const db = admin();
  for (const id of [firstClient.userId, secondClient.userId, trainerId]) {
    if (id && (await userExists(id))) await db.auth.admin.deleteUser(id);
  }
});

test("el entrenador borra a un cliente con su cuenta, sesiones y notas", async ({
  page,
}) => {
  await logIn(page, trainerEmail);
  await page.goto(`/es/clients/${firstClient.id}/edit`);

  await page.getByRole("button", { name: "Borrar cliente" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(
    "su ficha, sus sesiones, sus notas y su cuenta de la app",
  );
  await dialog.getByRole("button", { name: "Borrar" }).click();

  await expect(page).toHaveURL(/\/es\/clients/);
  await expect(page.getByText("Cliente borrado.")).toBeVisible();
  await expect(page.getByText(`Cliente Uno ${stamp}`)).toHaveCount(0);

  expect(await countWhere("clients", "id", firstClient.id)).toBe(0);
  expect(
    await countWhere("training_sessions", "client_id", firstClient.id),
  ).toBe(0);
  expect(await countWhere("notes", "client_id", firstClient.id)).toBe(0);
  expect(await countWhere("profiles", "id", firstClient.userId)).toBe(0);
  expect(await userExists(firstClient.userId)).toBe(false);
  // El otro cliente sigue
  expect(await countWhere("clients", "id", secondClient.id)).toBe(1);
});

test("el admin borra a un entrenador con sus clientes y sus cuentas", async ({
  page,
}) => {
  // Cuenta del seed (supabase/seed.sql)
  await logIn(page, "admin@ivanbcn.test", "ivanbcn-local-1234");
  await page.goto("/es/admin");

  await page.getByRole("button", { name: `Borrar a ${trainerName}` }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(`¿Borrar a ${trainerName}?`);
  await dialog.getByRole("button", { name: "Borrar" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(trainerName)).toHaveCount(0);

  expect(await userExists(trainerId)).toBe(false);
  expect(await countWhere("clients", "trainer_id", trainerId)).toBe(0);
  expect(await countWhere("training_sessions", "trainer_id", trainerId)).toBe(
    0,
  );
  expect(await countWhere("notes", "trainer_id", trainerId)).toBe(0);
  expect(await userExists(secondClient.userId)).toBe(false);
});
