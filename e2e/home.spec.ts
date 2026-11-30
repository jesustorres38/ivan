import { expect, test } from "@playwright/test";

test("home page is displayed and fits a mobile screen", async ({
  page,
  isMobile,
}) => {
  expect(isMobile).toBe(true);

  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "ivanbcn" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();

  // Sin desplazamiento horizontal
  const { contentWidth, deviceWidth } = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    deviceWidth: window.screen.width,
  }));
  expect(contentWidth).toBeLessThanOrEqual(deviceWidth);
});
