// Solo para leer ids del seed. createAdminClient no sirve aquí: importa "server-only" y falla
// fuera de Next.js.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Auditoría de accesibilidad (F5-08, #76): recorre las pantallas principales de cada rol, en
// español y en inglés, y pasa axe con las reglas WCAG 2.2 A/AA y sus buenas prácticas. Falla con
// cualquier incumplimiento y los lista todos juntos, pantalla a pantalla. Solo lee: usa las
// cuentas y los datos del seed (supabase/seed.sql) y no cambia nada. Necesita Supabase local.

const password = "ivanbcn-local-1234";
const locales = ["es", "en"] as const;

const lucia = "/clients/b0000000-0000-4000-8000-000000000001";
const javier = "/clients/b0000000-0000-4000-8000-000000000002";
const luciaSession = "c0000000-0000-4000-8000-000000000001";

const tags = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

type Check = {
  /** Ruta sin idioma. */
  path: string;
  /** Lo que hay que hacer antes de pasar axe, p. ej. abrir un diálogo. */
  prepare?: (page: Page) => Promise<void>;
  /** Nombre en el informe, si no basta con la ruta. */
  name?: string;
};

async function audit(page: Page, label: string) {
  // Con una transición a medias (un diálogo que se abre, un botón que vuelve de "Entrando…"), axe
  // mide colores intermedios y da falsos fallos de contraste.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState !== "running"),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(tags)
    .analyze();
  return violations.map(
    (violation) =>
      `${label}: [${violation.impact}] ${violation.id} — ${violation.help}\n` +
      violation.nodes
        .map((node) => `    ${node.target.join(" ")} ${node.failureSummary}`)
        .join("\n"),
  );
}

async function logIn(browser: Browser, email: string) {
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  await page.goto("/es/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
  return page;
}

async function sweep(page: Page, checks: Check[]) {
  const found: string[] = [];
  for (const locale of locales) {
    for (const check of checks) {
      const label = `/${locale}${check.name ?? check.path}`;
      await test.step(label, async () => {
        const response = await page.goto(`/${locale}${check.path}`);
        expect(response?.status(), label).toBeLessThan(500);
        await page.waitForLoadState("networkidle");
        await check.prepare?.(page);
        found.push(...(await audit(page, label)));
      });
    }
  }
  expect(found, found.join("\n")).toEqual([]);
}

/** Abre el diálogo de confirmación de la papelera de la cabecera. */
async function openDeleteDialog(page: Page) {
  await page
    .getByRole("button", {
      name: /^(Borrar|Delete) (sesión|nota|session|note)$/,
    })
    .click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
}

test("pantallas públicas", async ({ browser }) => {
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  await sweep(page, [
    { path: "/login" },
    {
      path: "/login",
      name: "/login (credenciales incorrectas)",
      prepare: async (page) => {
        await page.locator("input[type=email]").fill("nadie@ivanbcn.test");
        await page.locator("input[type=password]").fill("no-es-la-contraseña");
        await page.locator("button[type=submit]").click();
        await expect(page.getByRole("alert")).toBeVisible();
      },
    },
    { path: "/access/esto-no-es-un-token" },
    { path: "/privacy" },
    { path: "/legal" },
    { path: "/esta-pagina-no-existe" },
  ]);
});

test("administrador", async ({ browser }) => {
  const page = await logIn(browser, "admin@ivanbcn.test");
  await sweep(page, [{ path: "/admin" }, { path: "/settings" }]);
});

test("entrenador", async ({ browser }) => {
  // Son muchas pantallas, cada una dos veces
  test.setTimeout(180_000);
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data: note, error } = await db
    .from("notes")
    .select("id")
    .eq("client_id", "b0000000-0000-4000-8000-000000000001")
    .is("session_id", null)
    .limit(1)
    .single();
  if (error) throw error;

  const page = await logIn(browser, "marta@ivanbcn.test");
  await sweep(page, [
    { path: "/clients" },
    { path: "/clients?status=archived" },
    { path: "/clients/new" },
    {
      path: "/clients/new",
      name: "/clients/new (errores)",
      prepare: async (page) => {
        // El botón de guardar está en la barra fija, fuera del <form> (form=…)
        await page.locator("button[type=submit]").click();
        await expect(page.locator("[aria-invalid=true]").first()).toBeVisible();
      },
    },
    { path: lucia },
    {
      path: lucia,
      name: `${lucia} (pestaña de notas)`,
      prepare: async (page) => {
        const notes = page.getByRole("tab").nth(1);
        await notes.click();
        await expect(notes).toHaveAttribute("aria-selected", "true");
        // Espera a que termine la transición y quede un solo panel
        await expect(page.getByRole("tabpanel")).toHaveCount(1);
      },
    },
    { path: `${lucia}/edit` },
    { path: `${lucia}/access` },
    { path: `${javier}/access` },
    { path: `${lucia}/sessions/new` },
    { path: `${lucia}/sessions/${luciaSession}` },
    {
      path: `${lucia}/sessions/${luciaSession}`,
      name: `${lucia}/sessions/${luciaSession} (diálogo de borrar)`,
      prepare: openDeleteDialog,
    },
    { path: `${lucia}/sessions/${luciaSession}/edit` },
    { path: `${lucia}/notes/new` },
    { path: `${lucia}/notes/${note.id}/edit` },
    {
      path: `${lucia}/notes/${note.id}/edit`,
      name: `${lucia}/notes/${note.id}/edit (diálogo de borrar)`,
      prepare: openDeleteDialog,
    },
    { path: "/settings" },
    { path: "/settings/password" },
  ]);
});

test("cliente", async ({ browser }) => {
  const page = await logIn(browser, "lucia@ivanbcn.test");
  await sweep(page, [
    { path: "/home" },
    { path: "/home?notes=all" },
    { path: `/home/sessions/${luciaSession}` },
    { path: "/settings" },
    { path: "/settings/password" },
  ]);
});

test("se entra y se usa el diálogo de borrar solo con el teclado", async ({
  page,
}) => {
  await page.goto("/es/login");
  // El primer Tab lleva al email; desde ahí, Tab hasta la contraseña y Enter envía
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Correo electrónico")).toBeFocused();
  await page.keyboard.type("marta@ivanbcn.test");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeFocused();
  await page.keyboard.type(password);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/clients$/);

  await page.goto(`/es${lucia}/sessions/${luciaSession}`);
  const trash = page.getByRole("button", { name: "Borrar sesión" });
  await trash.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  // El foco entra en el diálogo y Escape lo cierra sin borrar, devolviéndolo a la papelera
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trash).toBeFocused();
});
