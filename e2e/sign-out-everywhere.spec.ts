// Solo para preparar y limpiar los datos de prueba y para hacer de "otro dispositivo" contra la
// API. createAdminClient no sirve aquí: importa "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

// "Cerrar sesión en todos los dispositivos" (#37) y el hueco que cierra #118 (ADR-005): el token
// de otro dispositivo sigue firmado y sin caducar, pero la base de datos ya no le da datos. Usa un
// entrenador propio, que se borra al terminar: cerrar todas sus sesiones no afecta a los demás
// tests. Necesita Supabase local.

const email = `todos-${Date.now()}@ivanbcn.test`;
const password = "una-contraseña-de-prueba";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

function admin() {
  return createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Lo que devuelve PostgREST al pedir los clientes con un access token. */
async function clientsWith(accessToken: string) {
  const response = await fetch(`${url}/rest/v1/clients?select=name`, {
    headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}` },
  });
  expect(response.status).toBe(200);
  return (await response.json()) as { name: string }[];
}

test.beforeAll(async () => {
  const db = admin();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const { error: profileError } = await db.from("profiles").insert({
    id: data.user.id,
    role: "trainer",
    display_name: "Entrenadora Todos",
  });
  if (profileError) throw profileError;
  const { error: clientError } = await db
    .from("clients")
    .insert({ trainer_id: data.user.id, name: "Cliente de Todos" });
  if (clientError) throw clientError;
});

test.afterAll(async () => {
  const db = admin();
  const { data } = await db.auth.admin.listUsers();
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) {
    await db.from("clients").delete().eq("trainer_id", user.id);
    await db.auth.admin.deleteUser(user.id);
  }
});

test("tras cerrar sesión en todos los dispositivos, el token de otro ya no lee datos", async ({
  page,
}) => {
  // Otro dispositivo, p. ej. un móvil perdido: entra y se queda con su access token
  const lost = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await lost.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  const stolenToken = data.session.access_token;
  expect(await clientsWith(stolenToken)).toEqual([
    { name: "Cliente de Todos" },
  ]);

  // Desde este dispositivo, Ajustes → Cerrar sesión en todos los dispositivos
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clients$/);
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "Cerrar sesión en todos los dispositivos" })
    .click();
  await expect(page).toHaveURL(/\/login$/);

  // El token sigue sin caducar (1 h), pero su sesión ya no existe: la API no devuelve nada
  expect(await clientsWith(stolenToken)).toEqual([]);
});
