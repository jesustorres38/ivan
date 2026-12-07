// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Restablecer el acceso de un cliente como Marta, del seed (supabase/seed.sql). Necesita Supabase
// local. El test crea su propio cliente con cuenta (cambiar la contraseña de Lucía rompería los
// demás tests) y lo borra al terminar.

const marta = "a0000000-0000-4000-8000-000000000011";
const suffix = Date.now();
const email = `gala-${suffix}@ivanbcn.test`;
const name = `Gala Prieto E2E ${suffix}`;
const oldPassword = "la-contraseña-olvidada";
const newPassword = "la-contraseña-nueva-1";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function logIn(page: Page, user: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(user);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

let clientId = "";

test.beforeAll(async () => {
  // Un cliente de Marta que ya tiene cuenta, como si hubiera aceptado su invitación
  const db = admin();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: oldPassword,
    email_confirm: true,
  });
  if (error) throw error;
  const userId = data.user.id;
  const { error: profileError } = await db
    .from("profiles")
    .insert({ id: userId, role: "client", display_name: name });
  if (profileError) throw profileError;
  const { data: client, error: clientError } = await db
    .from("clients")
    .insert({ trainer_id: marta, name, email, user_id: userId })
    .select("id")
    .single();
  if (clientError) throw clientError;
  clientId = client.id;
});

test.afterAll(async () => {
  const db = admin();
  await db.from("clients").delete().eq("id", clientId);
  const { data } = await db.auth.admin.listUsers();
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) await db.auth.admin.deleteUser(user.id);
});

test("el entrenador genera la recuperación y, al usarla, se cierran las demás sesiones del cliente", async ({
  page,
  browser,
}) => {
  // El cliente tiene la sesión abierta en otro dispositivo
  const otherDevice = await browser.newContext();
  const otherPage = await otherDevice.newPage();
  await logIn(otherPage, email, oldPassword);
  await expect(otherPage).toHaveURL(/\/home$/);

  let url = "";
  await test.step("Marta genera el enlace de recuperación", async () => {
    await logIn(page, "marta@ivanbcn.test", "ivanbcn-local-1234");
    await expect(page).toHaveURL(/\/clients$/);
    await page.goto(`/clients/${clientId}/access`);
    await expect(
      page.getByRole("heading", { name: "Recuperar contraseña" }),
    ).toBeVisible();
    // Un cliente con cuenta no se invita
    await expect(
      page.getByRole("button", { name: "Generar invitación" }),
    ).toHaveCount(0);

    await page
      .getByRole("button", { name: "Generar recuperación (24 h)" })
      .click();
    const link = page.getByRole("group", { name: `Recuperación de ${name}` });
    await expect(link).toBeVisible();
    await expect(link).toContainText("Caduca en 24 horas");
    url = await link.getByLabel("Enlace").inputValue();
    expect(url).toMatch(/\/access\/[A-Za-z0-9_-]{43}$/);

    const href = await link
      .getByRole("link", { name: /WhatsApp/ })
      .getAttribute("href");
    expect(new URL(href!).searchParams.get("text")).toBe(
      `Hola Gala, aquí tienes tu enlace para crear una nueva contraseña en ivanbcn: ${url} (caduca en 24 horas)`,
    );
    await expect(
      page.getByText(/^Hay un enlace de recuperación sin usar que caduca el /),
    ).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  await test.step("el cliente crea una contraseña nueva con el enlace", async () => {
    const device = await browser.newContext();
    const clientPage = await device.newPage();
    await clientPage.goto(url);
    await expect(
      clientPage.getByRole("heading", {
        level: 1,
        name: "Crea una nueva contraseña",
      }),
    ).toBeVisible();
    await clientPage.getByLabel("Nueva contraseña").fill(newPassword);
    await clientPage.getByLabel("Confirmar contraseña").fill(newPassword);
    await clientPage
      .getByRole("button", { name: "Guardar contraseña" })
      .click();
    await expect(clientPage).toHaveURL(/\/home$/);

    // El enlace no sirve dos veces
    await clientPage.goto(url);
    await expect(
      clientPage.getByRole("heading", { name: "Este enlace ya se ha usado" }),
    ).toBeVisible();
    await device.close();
  });

  await test.step("la sesión del otro dispositivo se ha cerrado", async () => {
    await otherPage.reload();
    await expect(otherPage).toHaveURL(/\/login$/);
    await otherDevice.close();
  });

  await test.step("la contraseña antigua ya no vale", async () => {
    const device = await browser.newContext();
    const clientPage = await device.newPage();
    await logIn(clientPage, email, oldPassword);
    await expect(
      clientPage.getByText("Email o contraseña incorrectos."),
    ).toBeVisible();
    await device.close();
  });

  // Ya no queda ningún enlace pendiente
  await page.reload();
  await expect(page.getByText(/^Hay un enlace de recuperación/)).toHaveCount(0);
});
