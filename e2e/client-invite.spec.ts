// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Invitar a un cliente como Marta, del seed (supabase/seed.sql). Necesita Supabase local. Cada
// test crea su cliente (los del seed tienen el estado del acceso que comprueba
// client-detail.spec.ts) y se borran al terminar, con sus invitaciones.

const marta = "a0000000-0000-4000-8000-000000000011";
const suffix = Date.now();

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Un cliente nuevo de Marta, sin cuenta. Devuelve su id. */
async function createTestClient(name: string, email: string | null) {
  const { data, error } = await admin()
    .from("clients")
    .insert({ trainer_id: marta, name, email })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Texto visible: con cacheComponents, las páginas visitadas siguen en el DOM, ocultas. */
function visible(page: Page, text: string | RegExp) {
  return page.getByText(text).filter({ visible: true });
}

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
  // Las cuentas creadas al aceptar (en cascada, su perfil); después, sus fichas
  const { data, error } = await admin().auth.admin.listUsers();
  if (error) throw error;
  for (const user of data.users) {
    if (user.email?.endsWith(`-${suffix}@ivanbcn.test`)) {
      await admin().auth.admin.deleteUser(user.id);
    }
  }
  await admin().from("clients").delete().like("name", `% E2E ${suffix}`);
});

test("invita a un cliente y comparte el enlace con un mensaje en español y en inglés", async ({
  page,
}) => {
  const name = `Iker Sanz E2E ${suffix}`;
  const clientId = await createTestClient(name, `iker-${suffix}@ivanbcn.test`);

  // Desde su detalle, "Gestionar acceso"
  await page.goto(`/clients/${clientId}`);
  await expect(visible(page, "Sin acceso")).toBeVisible();
  await page.getByRole("link", { name: "Gestionar acceso" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${clientId}/access$`));
  await expect(
    page.getByRole("heading", { level: 1, name: "Acceso a la app" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Generar invitación" }).click();

  const link = page.getByRole("group", { name: `Invitación de ${name}` });
  await expect(link).toBeVisible();
  const url = await link.getByLabel("Enlace").inputValue();
  expect(url).toMatch(/\/access\/[A-Za-z0-9_-]{43}$/);

  // WhatsApp abre el chat con el mensaje bilingüe y el enlace al final
  const href = await link
    .getByRole("link", { name: /WhatsApp/ })
    .getAttribute("href");
  const message = new URL(href!).searchParams.get("text")!;
  expect(message.split("\n")).toEqual([
    "Hola Iker, aquí tienes tu enlace para acceder a ivanbcn y ver tus entrenamientos (caduca en 7 días):",
    "Hi Iker, here is your link to access ivanbcn and see your training sessions (expires in 7 days):",
    url,
  ]);
  await expect(link.getByRole("button", { name: "Copiar" })).toBeVisible();

  // El estado pasa a pendiente, con la fecha en que caduca
  await expect(visible(page, "Invitación pendiente")).toBeVisible();
  await expect(visible(page, /^La invitación caduca el /)).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  // Otro enlace deja sin valor el anterior
  await page.getByRole("button", { name: "Generar otro enlace" }).click();
  await expect(link.getByLabel("Enlace")).not.toHaveValue(url);
  await page.goto(url);
  await expect(
    page.getByRole("heading", { name: "Este enlace ya no vale" }),
  ).toBeVisible();

  // En el detalle, el estado también ha cambiado
  await page.goto(`/clients/${clientId}`);
  await expect(visible(page, "Invitación pendiente")).toBeVisible();
});

test("sin correo no se puede invitar: lleva a añadirlo", async ({ page }) => {
  const clientId = await createTestClient(`Olga Ruiz E2E ${suffix}`, null);

  await page.goto(`/clients/${clientId}/access`);
  await expect(visible(page, /hace falta su correo electrónico/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Generar invitación" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Añadir correo" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${clientId}/edit$`));
});

test("un cliente con cuenta no se invita: solo se le puede recuperar la contraseña", async ({
  page,
}) => {
  // Lucía ya tiene cuenta (seed)
  await page.goto("/clients/b0000000-0000-4000-8000-000000000001/access");
  await expect(visible(page, "Con acceso")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Generar (invitación|otro enlace)$/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Generar recuperación (24 h)" }),
  ).toBeVisible();
});

test("el acceso de un cliente de otro entrenador da 404", async ({ page }) => {
  // Sara es clienta de Leo
  await page.goto("/clients/b0000000-0000-4000-8000-000000000005/access");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});

test("anula la invitación después de confirmar y su enlace deja de valer", async ({
  page,
}) => {
  const clientId = await createTestClient(
    `Pau Gil E2E ${suffix}`,
    `pau-${suffix}@ivanbcn.test`,
  );
  await page.goto(`/clients/${clientId}/access`);
  // Sin invitación no hay nada que anular
  await expect(
    page.getByRole("button", { name: "Anular invitación" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Generar invitación" }).click();
  const url = await page
    .getByRole("group", { name: /^Invitación de / })
    .getByLabel("Enlace")
    .inputValue();

  // Cancelar no anula
  await page.getByRole("button", { name: "Anular invitación" }).click();
  const dialog = page.getByRole("alertdialog", {
    name: "¿Anular la invitación?",
  });
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  await expect(visible(page, "Invitación pendiente")).toBeVisible();

  await page.getByRole("button", { name: "Anular invitación" }).click();
  await dialog.getByRole("button", { name: "Anular" }).click();

  // Vuelve a "Sin acceso", sin el enlace en pantalla, y se puede invitar de nuevo
  await expect(visible(page, "Sin acceso")).toBeVisible();
  await expect(
    visible(page, "La última invitación se anuló: su enlace ya no vale."),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: /^Invitación de / }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Generar invitación" }),
  ).toBeVisible();

  await page.goto(url);
  await expect(
    page.getByRole("heading", { name: "Este enlace ya no vale" }),
  ).toBeVisible();
});

test("una invitación caducada se ve como caducada y se puede generar otra", async ({
  page,
}) => {
  const clientId = await createTestClient(
    `Rut Mas E2E ${suffix}`,
    `rut-${suffix}@ivanbcn.test`,
  );
  const { error } = await admin()
    .from("invitations")
    .insert({
      client_id: clientId,
      type: "invite",
      email: `rut-${suffix}@ivanbcn.test`,
      token_hash: "0".repeat(56) + String(suffix).slice(-8),
      // Creada hace 8 días: caducó ayer
      created_at: new Date(Date.now() - 8 * 86_400_000).toISOString(),
      expires_at: new Date(Date.now() - 86_400_000).toISOString(),
    });
  if (error) throw error;

  await page.goto(`/clients/${clientId}/access`);
  await expect(visible(page, "Invitación caducada")).toBeVisible();
  await expect(
    visible(page, /^La invitación caducó el .* sin usarse\.$/),
  ).toBeVisible();
  // Caducada no vale: no hay nada que anular
  await expect(
    page.getByRole("button", { name: "Anular invitación" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Generar otro enlace" }),
  ).toBeVisible();
});

/** Genera la invitación desde "Acceso a la app" y devuelve su enlace. */
async function generateInvite(page: Page, clientId: string) {
  await page.goto(`/clients/${clientId}/access`);
  await page.getByRole("button", { name: "Generar invitación" }).click();
  return page
    .getByRole("group", { name: /^Invitación de / })
    .getByLabel("Enlace")
    .inputValue();
}

test("el cliente acepta la invitación, crea su contraseña y ve su historial anterior", async ({
  page,
  browser,
}) => {
  const name = `Ane Vidal E2E ${suffix}`;
  const email = `ane-${suffix}@ivanbcn.test`;
  const password = "una-contraseña-de-prueba";
  const clientId = await createTestClient(name, email);
  // Una sesión de antes de tener cuenta
  const { error } = await admin().from("training_sessions").insert({
    client_id: clientId,
    trainer_id: marta,
    date: "2026-11-02",
    duration_min: 60,
    type: "technique",
  });
  if (error) throw error;
  const url = await generateInvite(page, clientId);

  // El cliente abre el enlace en su móvil, sin sesión
  const context = await browser.newContext();
  const clientPage = await context.newPage();
  await clientPage.goto(url);
  await expect(
    clientPage.getByRole("heading", { level: 1, name: `Hola, ${name}` }),
  ).toBeVisible();
  await expect(
    clientPage.getByText(/^Tu entrenador Marta Ruiz te ha dado acceso/),
  ).toBeVisible();
  await expect(clientPage.getByText(email)).toBeVisible();
  const results = await new AxeBuilder({ page: clientPage }).analyze();
  expect(results.violations).toEqual([]);

  await clientPage.getByLabel("Crea tu contraseña").fill(password);
  await clientPage.getByLabel("Confirmar contraseña").fill(password);
  await clientPage.getByRole("button", { name: "Activar mi cuenta" }).click();
  await expect(clientPage).toHaveURL(/\/home$/);

  // Su cuenta lleva el email del enlace y ve el historial de antes de tenerla (RLS)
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
  const { data: sessions } = await asClient
    .from("training_sessions")
    .select("date")
    .eq("client_id", clientId);
  expect(sessions).toEqual([{ date: "2026-11-02" }]);

  // El enlace no sirve dos veces
  await clientPage.goto(url);
  await expect(
    clientPage.getByRole("heading", { name: "Este enlace ya se ha usado" }),
  ).toBeVisible();
  await context.close();

  // El entrenador lo ve con acceso
  await page.goto(`/clients/${clientId}/access`);
  await expect(visible(page, "Con acceso")).toBeVisible();
});

test("si el correo del cliente cambia, su invitación anterior no vale", async ({
  page,
  browser,
}) => {
  const clientId = await createTestClient(
    `Bea Soto E2E ${suffix}`,
    `bea-${suffix}@ivanbcn.test`,
  );
  const url = await generateInvite(page, clientId);
  const { error } = await admin()
    .from("clients")
    .update({ email: `bea-nuevo-${suffix}@ivanbcn.test` })
    .eq("id", clientId);
  if (error) throw error;

  const context = await browser.newContext();
  const clientPage = await context.newPage();
  await clientPage.goto(url);
  await expect(
    clientPage.getByRole("heading", { name: "Este enlace no es válido" }),
  ).toBeVisible();
  await context.close();
});
