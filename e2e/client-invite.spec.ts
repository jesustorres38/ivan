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
  await expect(visible(page, /^Caduca el /)).toBeVisible();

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

test("un cliente con cuenta no se invita", async ({ page }) => {
  // Lucía ya tiene cuenta (seed)
  await page.goto("/clients/b0000000-0000-4000-8000-000000000001/access");
  await expect(visible(page, "Con acceso")).toBeVisible();
  await expect(page.getByRole("button", { name: /Generar/ })).toHaveCount(0);
});

test("el acceso de un cliente de otro entrenador da 404", async ({ page }) => {
  // Sara es clienta de Leo
  await page.goto("/clients/b0000000-0000-4000-8000-000000000005/access");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});
