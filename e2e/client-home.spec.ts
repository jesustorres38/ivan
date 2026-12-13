// Solo para preparar y limpiar los datos de prueba. createAdminClient no sirve aquí: importa
// "server-only" y falla fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Inicio del cliente con Lucía, del seed (supabase/seed.sql): 6 sesiones y 4 notas de Marta. El
// estado vacío usa un cliente propio, con cuenta y sin historial, que se borra al terminar.
// Necesita Supabase local.

const SEED_PASSWORD = "ivanbcn-local-1234";
const marta = "a0000000-0000-4000-8000-000000000011";

async function logIn(page: Page, email: string, password = SEED_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/home$/);
}

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

test("el cliente ve las notas recientes de su entrenador y su historial, sin poder editar", async ({
  page,
}) => {
  // Sin el aviso de instalar la app (e2e/pwa.spec.ts): su botón de cerrar no cuenta como editar
  await page.addInitScript(() => {
    localStorage.setItem("ivanbcn:install-notice-dismissed", "e2e");
  });
  await logIn(page, "lucia@ivanbcn.test");

  await expect(
    page.getByRole("heading", { level: 1, name: "Hola, Lucía" }),
  ).toBeVisible();
  await expect(page.getByText("Entrenador: Marta Ruiz")).toBeVisible();

  // Las 3 notas más recientes, la última primero
  const notes = page.getByRole("region", { name: "Notas de tu entrenador" });
  await expect(notes.getByRole("listitem")).toHaveCount(3);
  await expect(notes.getByRole("listitem").first()).toContainText(
    "Muy buen sparring",
  );
  // Las fechas del seed dependen del día en que se cargó: solo se comprueba el autor
  await expect(notes.getByRole("listitem").first()).toContainText(
    /^Marta Ruiz · /,
  );
  // Una nota de una sesión dice de cuál es
  await expect(notes.getByRole("listitem").first()).toContainText("Sesión del");

  // Su historial, de la más reciente a la más antigua
  const history = page.getByRole("region", { name: "Tu historial" });
  await expect(history.getByText("6 sesiones")).toBeVisible();
  await expect(history.getByRole("listitem")).toHaveCount(6);
  await expect(history.getByRole("listitem").first()).toContainText(
    "Sparring · 60 min · Int. 8/10",
  );
  await expect(history.getByRole("listitem").first()).toContainText(
    "Tres asaltos de sparring controlado",
  );

  // Solo lectura: ni botones ni enlaces para crear, editar o borrar. Los enlaces solo llevan a
  // sus sesiones (las 6 tarjetas y la sesión de la nota) y a ver todas las notas
  const main = page.getByRole("main");
  await expect(main.getByRole("button")).toHaveCount(0);
  const hrefs = await main
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(hrefs).toHaveLength(8);
  for (const href of hrefs) {
    expect(href).toMatch(/^\/es\/home(\/sessions\/[0-9a-f-]{36}|\?notes=all)$/);
  }

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  // Todas las notas y vuelta a las recientes
  await page.getByRole("link", { name: "Ver todas las notas (4)" }).click();
  await expect(page).toHaveURL(/\/home\?notes=all$/);
  await expect(notes.getByRole("listitem")).toHaveCount(4);
  await page.getByRole("link", { name: "Ver solo las recientes" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(3);
});

test("desde Ajustes, el cliente cierra sesión", async ({ page }) => {
  await logIn(page, "lucia@ivanbcn.test");

  await page.getByRole("link", { name: "Ajustes" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  // "Volver" lleva a su inicio, no al del entrenador
  await expect(page.getByRole("link", { name: "Volver" })).toHaveAttribute(
    "href",
    "/es/home",
  );
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
});

test.describe("sin historial", () => {
  const suffix = Date.now();
  const email = `rosa-${suffix}@ivanbcn.test`;
  const password = "una-contraseña-de-prueba";
  let clientId = "";

  test.beforeAll(async () => {
    const db = admin();
    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    const { error: profileError } = await db
      .from("profiles")
      .insert({ id: data.user.id, role: "client", display_name: "Rosa" });
    if (profileError) throw profileError;
    const { data: client, error: clientError } = await db
      .from("clients")
      .insert({
        trainer_id: marta,
        name: `Rosa Gil E2E ${suffix}`,
        email,
        user_id: data.user.id,
      })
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

  test("muestra los estados vacíos", async ({ page }) => {
    await logIn(page, email, password);

    await expect(
      page.getByRole("heading", { level: 1, name: "Hola, Rosa" }),
    ).toBeVisible();
    await expect(
      page.getByText("Tu entrenador todavía no te ha dejado notas."),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Todavía no hay sesiones. Cuando tu entrenador registre la primera, la verás aquí.",
      ),
    ).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(0);

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
