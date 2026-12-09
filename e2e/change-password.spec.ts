// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Cambiar contraseña desde Ajustes, con un entrenador propio que se borra al terminar (no se toca
// la contraseña de las cuentas del seed, que usan los demás tests). La actual la comprueba
// Supabase Auth: necesita Supabase local con `require_current_password` (supabase/config.jsonc).

const email = `contrasena-${Date.now()}@ivanbcn.test`;
const oldPassword = "la-contraseña-de-antes";
const newPassword = "la-contraseña-de-ahora";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function logIn(page: Page, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test.beforeAll(async () => {
  const db = admin();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: oldPassword,
    email_confirm: true,
  });
  if (error) throw error;
  const { error: profileError } = await db.from("profiles").insert({
    id: data.user.id,
    role: "trainer",
    display_name: "Entrenadora Contraseña",
  });
  if (profileError) throw profileError;
});

test.afterAll(async () => {
  const db = admin();
  const { data } = await db.auth.admin.listUsers();
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) await db.auth.admin.deleteUser(user.id);
});

test("cambia la contraseña pidiendo la actual y cierra las demás sesiones", async ({
  browser,
}) => {
  // axe necesita páginas creadas con browser.newContext()
  const phoneContext = await browser.newContext({ locale: "es-ES" });
  const laptopContext = await browser.newContext({ locale: "es-ES" });
  const phone = await phoneContext.newPage();
  const laptop = await laptopContext.newPage();

  await test.step("entra en los dos dispositivos", async () => {
    await logIn(laptop, oldPassword);
    await expect(laptop).toHaveURL(/\/es\/clients$/);
    await logIn(phone, oldPassword);
    await expect(phone).toHaveURL(/\/es\/clients$/);
  });

  await test.step("abre Cambiar contraseña desde Ajustes", async () => {
    await phone.getByRole("link", { name: "Ajustes" }).click();
    await phone.getByRole("link", { name: "Cambiar contraseña" }).click();
    await expect(phone).toHaveURL(/\/es\/settings\/password$/);
    await expect(
      phone.getByRole("heading", { level: 1, name: "Cambiar contraseña" }),
    ).toBeVisible();

    const results = await new AxeBuilder({ page: phone }).analyze();
    expect(results.violations).toEqual([]);
  });

  const current = phone.getByLabel("Contraseña actual", { exact: true });
  const fresh = phone.getByLabel("Nueva contraseña", { exact: true });
  const confirm = phone.getByLabel("Confirmar nueva contraseña", {
    exact: true,
  });
  const save = phone.getByRole("button", { name: "Guardar contraseña" });
  // Solo los errores del formulario: Next.js tiene otro role="alert" que anuncia cada ruta

  await test.step("con la actual incorrecta no cambia nada", async () => {
    await current.fill("no-es-la-contraseña");
    await fresh.fill(newPassword);
    await confirm.fill(newPassword);
    await save.click();

    await expect(phone.getByRole("main").getByRole("alert")).toHaveText(
      "La contraseña actual no es correcta.",
    );
    await expect(current).toHaveAttribute("aria-invalid", "true");
  });

  await test.step("con menos de 12 caracteres tampoco", async () => {
    await current.fill(oldPassword);
    await fresh.fill("corta");
    await confirm.fill("corta");
    await save.click();

    await expect(phone.getByRole("main").getByRole("alert")).toHaveText(
      "La contraseña debe tener al menos 12 caracteres.",
    );
  });

  await test.step("con la actual correcta la cambia y vuelve a Ajustes", async () => {
    await fresh.fill(newPassword);
    await confirm.fill(newPassword);
    await save.click();

    await expect(phone).toHaveURL(/\/es\/settings$/);
    await expect(phone.getByRole("status")).toHaveText(
      "Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos.",
    );
  });

  await test.step("el otro dispositivo pierde la sesión", async () => {
    await laptop.reload();
    await expect(laptop).toHaveURL(/\/es\/login$/);
  });

  await test.step("la antigua ya no vale y la nueva sí", async () => {
    await logIn(laptop, oldPassword);
    await expect(laptop.getByRole("main").getByRole("alert")).toHaveText(
      "Email o contraseña incorrectos.",
    );
    await expect(laptop).toHaveURL(/\/es\/login$/);

    await logIn(laptop, newPassword);
    await expect(laptop).toHaveURL(/\/es\/clients$/);
  });

  await phoneContext.close();
  await laptopContext.close();
});
