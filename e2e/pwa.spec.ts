import { expect, test } from "@playwright/test";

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
