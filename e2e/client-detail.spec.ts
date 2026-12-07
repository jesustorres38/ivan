import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Detalle de los clientes de Marta, del seed (supabase/seed.sql). Necesita Supabase local.
// Lucía: 6 sesiones, 4 notas y cuenta propia. Javier: invitación pendiente. Nora: invitación
// caducada. Pablo: archivado, con 45 sesiones.

const lucia = "/clients/b0000000-0000-4000-8000-000000000001";

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("marta@ivanbcn.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("ivanbcn-local-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clients$/);
});

test("el entrenador abre un cliente y ve su perfil, su historial y sus notas", async ({
  page,
}) => {
  await page
    .getByRole("link", { name: "Lucía Fernández", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`${lucia}$`));

  await expect(
    page.getByRole("heading", { level: 1, name: "Lucía Fernández" }),
  ).toBeVisible();
  await expect(
    page.getByText("Preparar su primer combate amateur en primavera"),
  ).toBeVisible();
  await expect(page.getByText("Con acceso")).toBeVisible();
  await expect(page.getByRole("link", { name: "Editar perfil" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nueva sesión" })).toBeVisible();

  // Historial: de la más reciente a la más antigua
  const history = page.getByRole("tabpanel");
  await expect(
    page.getByRole("tab", { name: "Historial (6)" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(history.getByRole("listitem")).toHaveCount(6);
  await expect(history.getByRole("listitem").first()).toContainText(
    "Sparring · 60 min · Int. 8/10",
  );
  const dates = await history
    .locator("time")
    .evaluateAll((times) =>
      times.map((time) => time.getAttribute("datetime") ?? ""),
    );
  expect(dates).toEqual(dates.toSorted().toReversed());

  await page.getByRole("tab", { name: "Notas (4)" }).click();
  await expect(page).toHaveURL(new RegExp(`${lucia}\\?tab=notes$`));
  const notes = page.getByRole("tabpanel");
  await expect(notes.getByRole("listitem")).toHaveCount(4);
  await expect(notes.getByRole("listitem").first()).toContainText(
    "La semana que viene subimos a cuatro asaltos.",
  );
  await expect(notes.getByRole("listitem").first()).toContainText(
    /Sesión del /,
  );

  // Al volver, sigue en Notas
  await page.reload();
  await expect(page.getByRole("tab", { name: "Notas (4)" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("muestra el estado del acceso de cada cliente", async ({ page }) => {
  await page.goto("/clients/b0000000-0000-4000-8000-000000000002");
  await expect(page.getByText("Invitación pendiente")).toBeVisible();

  await page.goto("/clients/b0000000-0000-4000-8000-000000000003");
  await expect(page.getByText("Invitación caducada")).toBeVisible();
});

test("un cliente archivado se ve con su historial, sin botón de sesión ni de nota", async ({
  page,
}) => {
  await page.goto("/clients/b0000000-0000-4000-8000-000000000004");

  await expect(page.getByText("Archivado", { exact: true })).toBeVisible();
  await expect(page.getByText("Sin acceso")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Historial (45)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nueva sesión" })).toHaveCount(0);
  // Tampoco se le escriben notas nuevas
  await page.getByRole("tab", { name: /^Notas/ }).click();
  await expect(page.getByRole("link", { name: "Nueva nota" })).toHaveCount(0);
  await page.goto("/clients/b0000000-0000-4000-8000-000000000004/notes/new");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});

test("el historial carga 20 sesiones y Ver más trae las siguientes", async ({
  page,
}) => {
  const pablo = "/clients/b0000000-0000-4000-8000-000000000004";
  await page.goto(pablo);
  const history = page.getByRole("tabpanel");
  const sessions = history.getByRole("listitem");

  await expect(sessions).toHaveCount(20);
  await expect(
    history.getByText("Se muestran las 20 sesiones más recientes de 45."),
  ).toBeVisible();

  await history.getByRole("link", { name: "Ver 20 más" }).click();
  await expect(page).toHaveURL(
    new RegExp(`${pablo}\\?sessions=40#session-21$`),
  );
  await expect(sessions).toHaveCount(40);
  // Sigue desde la primera sesión nueva
  await expect(sessions.nth(20)).toBeFocused();
  await expect(sessions.nth(20)).toBeInViewport();

  await history.getByRole("link", { name: "Ver 5 más" }).click();
  await expect(sessions).toHaveCount(45);
  await expect(sessions.nth(40)).toBeFocused();
  await expect(history.getByRole("link", { name: /^Ver/ })).toHaveCount(0);
  await expect(history.getByText(/Se muestran/)).toHaveCount(0);

  // De la más reciente a la más antigua
  await expect(sessions.last()).toContainText("Clase 1");
  const dates = await history
    .locator("time")
    .evaluateAll((times) =>
      times.map((time) => time.getAttribute("datetime") ?? ""),
    );
  expect(dates).toEqual(dates.toSorted().toReversed());

  // Atrás vuelve a 40
  await page.goBack();
  await expect(sessions).toHaveCount(40);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("un cliente de otro entrenador da 404", async ({ page }) => {
  // Sara es clienta de Leo
  await page.goto("/clients/b0000000-0000-4000-8000-000000000005");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByText("Sara")).toHaveCount(0);
});

test("el detalle cabe en un móvil y no tiene errores de accesibilidad", async ({
  page,
}) => {
  await page.goto(lucia);
  await expect(page.getByRole("tab", { name: "Historial (6)" })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);

  for (const tab of ["Historial (6)", "Notas (4)"]) {
    await page.getByRole("tab", { name: tab }).click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  }
});
