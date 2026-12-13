import { expect, test } from "@playwright/test";

// El resto de e2e bloquea el service worker (playwright.config.ts); aquí es lo que se prueba
test.use({ serviceWorkers: "allow" });

// App instalable (F5-06): lo que Android e iPhone necesitan para instalarla y abrirla a pantalla
// completa, y un service worker que solo guarda archivos estáticos, nunca páginas con datos.

test("publica un manifest instalable con sus iconos", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);

  const manifest = await response.json();
  expect(manifest).toMatchObject({
    name: "ivanbcn",
    start_url: "/",
    display: "standalone",
  });

  for (const icon of manifest.icons as { src: string }[]) {
    const image = await request.get(icon.src);
    expect(image.ok(), icon.src).toBe(true);
    expect(image.headers()["content-type"]).toBe("image/png");
  }
});

test("las páginas enlazan el manifest y lo que necesita el iPhone", async ({
  page,
}) => {
  await page.goto("/es/login");

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    /manifest\.webmanifest/,
  );
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#0037b0",
  );
  // iPhone: icono de la pantalla de inicio y abrir sin la barra de Safari
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "/icons/apple-touch-icon.png",
  );
  await expect(
    page.locator('meta[name="mobile-web-app-capable"]'),
  ).toHaveAttribute("content", "yes");
  await expect(
    page.locator('meta[name="apple-mobile-web-app-title"]'),
  ).toHaveAttribute("content", "ivanbcn");
});

test("el service worker se sirve sin pasar por el login ni por el idioma", async ({
  request,
}) => {
  const response = await request.get("/serwist/sw.js", { maxRedirects: 0 });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain(
    "application/javascript",
  );
  expect(response.headers()["service-worker-allowed"]).toBe("/");
});

test("registra el service worker para toda la app y solo guarda archivos estáticos", async ({
  page,
}) => {
  await page.goto("/es/login");

  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.scope;
  });
  expect(new URL(scope).pathname).toBe("/");

  // Espera a que termine de guardar los archivos de la versión
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const names = await caches.keys();
        const urls: string[] = [];
        for (const name of names) {
          const cache = await caches.open(name);
          for (const request of await cache.keys()) {
            urls.push(new URL(request.url).pathname);
          }
        }
        return urls;
      }),
    )
    .toEqual(expect.arrayContaining(["/icons/icon-192.png"]));

  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        urls.push(new URL(request.url).pathname);
      }
    }
    return urls;
  });
  // Ninguna página (/es/..., /en/...) ni datos: solo la versión publicada y los iconos
  for (const url of cached) {
    expect(url, url).toMatch(/^\/(_next\/static|icons)\//);
  }
});

test.describe("aviso de instalar", () => {
  const SEED_PASSWORD = "ivanbcn-local-1234";

  async function logInAsMarta(page: import("@playwright/test").Page) {
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill("marta@ivanbcn.test");
    await page.getByLabel("Contraseña", { exact: true }).fill(SEED_PASSWORD);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/es\/clients$/);
  }

  // El proyecto emula un Pixel 7: Android con Chrome
  test("en Android sale en el inicio, se cierra y no vuelve", async ({
    page,
  }) => {
    await logInAsMarta(page);

    const notice = page.getByRole("region", {
      name: "Instala ivanbcn en tu móvil",
    });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("Android (Chrome)");

    await notice
      .getByRole("button", { name: "Cerrar aviso de instalación" })
      .click();
    await expect(notice).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
    await expect(notice).toHaveCount(0);
  });

  test("en el iPhone explica cómo añadirla desde Safari", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: "es-ES",
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    });
    const page = await context.newPage();
    await logInAsMarta(page);

    await expect(
      page.getByRole("region", { name: "Instala ivanbcn en tu móvil" }),
    ).toContainText("Pulsa Compartir y elige Añadir a pantalla de inicio.");

    await context.close();
  });

  test("Ajustes explica cómo instalarla en los dos móviles", async ({
    page,
  }) => {
    await logInAsMarta(page);
    await page.getByRole("link", { name: "Ajustes" }).click();

    const section = page.getByRole("region", {
      name: "Instalar app en el móvil",
    });
    await expect(section).toContainText("iPhone (Safari)");
    await expect(section).toContainText("Android (Chrome)");
  });
});
