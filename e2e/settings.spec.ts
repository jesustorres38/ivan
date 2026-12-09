// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Ajustes: el idioma elegido se guarda en el perfil y se mantiene en otros dispositivos. Usa un
// entrenador propio, que se borra al terminar, para no cambiar el idioma de las cuentas del seed
// mientras otros tests las usan. Necesita Supabase local.

const email = `idioma-${Date.now()}@ivanbcn.test`;
const password = "una-contraseña-de-prueba";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function logIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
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
    display_name: "Entrenadora Idioma",
  });
  if (profileError) throw profileError;
});

test.afterAll(async () => {
  const db = admin();
  const { data } = await db.auth.admin.listUsers();
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) await db.auth.admin.deleteUser(user.id);
});

test("el idioma elegido en Ajustes se mantiene en otro dispositivo", async ({
  browser,
}) => {
  // Dos dispositivos con el navegador en español, cada uno con sus cookies. axe necesita páginas
  // creadas con browser.newContext().
  const phoneContext = await browser.newContext({ locale: "es-ES" });
  const laptopContext = await browser.newContext({ locale: "es-ES" });
  const phone = await phoneContext.newPage();
  const laptop = await laptopContext.newPage();

  await test.step("en el móvil, cambia a inglés desde Ajustes", async () => {
    await logIn(phone);
    await expect(phone).toHaveURL(/\/es\/clients$/);
    await phone.getByRole("link", { name: "Ajustes" }).click();
    await expect(
      phone.getByRole("heading", { level: 1, name: "Ajustes" }),
    ).toBeVisible();

    const results = await new AxeBuilder({ page: phone }).analyze();
    expect(results.violations).toEqual([]);

    await phone.getByRole("button", { name: "English, EN" }).click();

    await expect(phone).toHaveURL(/\/en\/settings$/);
    await expect(
      phone.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    await expect(
      phone.getByRole("button", { name: "English, EN" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  await test.step("en el portátil, al iniciar sesión ya está en inglés", async () => {
    await logIn(laptop);
    await expect(laptop).toHaveURL(/\/en\/clients$/);
    await expect(laptop.locator("html")).toHaveAttribute("lang", "en");
  });

  await test.step("vuelve a español y el otro dispositivo lo sigue al abrir la app", async () => {
    await phone.getByRole("button", { name: "Español, ES" }).click();
    await expect(phone).toHaveURL(/\/es\/settings$/);

    // El portátil sigue con sesión: al abrir la app desde la raíz, pasa al idioma del perfil
    await laptop.goto("/");
    await expect(laptop).toHaveURL(/\/es\/clients$/);
  });

  await phoneContext.close();
  await laptopContext.close();
});
