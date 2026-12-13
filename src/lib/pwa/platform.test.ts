import { describe, expect, it } from "vitest";

import { detectInstallPlatform, isRunningInstalled } from "./platform";

const iPhone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const iPadOS =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const android =
  "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const desktop =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

describe("detectInstallPlatform", () => {
  it("reconoce el iPhone", () => {
    expect(detectInstallPlatform(iPhone, 5)).toBe("ios");
  });

  it("reconoce el iPad aunque se presente como un Mac, por la pantalla táctil", () => {
    expect(detectInstallPlatform(iPadOS, 5)).toBe("ios");
    // Un Mac de verdad no tiene pantalla táctil
    expect(detectInstallPlatform(iPadOS, 0)).toBeNull();
  });

  it("reconoce Android", () => {
    expect(detectInstallPlatform(android, 5)).toBe("android");
  });

  it("no muestra nada en el ordenador", () => {
    expect(detectInstallPlatform(desktop, 0)).toBeNull();
  });
});

describe("isRunningInstalled", () => {
  function windowWith(standaloneMedia: boolean, iosStandalone?: boolean) {
    return {
      matchMedia: () => ({ matches: standaloneMedia }),
      navigator: { standalone: iosStandalone },
    } as unknown as Window;
  }

  it("sabe si se ha abierto desde el icono", () => {
    expect(isRunningInstalled(windowWith(true))).toBe(true);
    expect(isRunningInstalled(windowWith(false, true))).toBe(true);
  });

  it("y si se está usando en el navegador", () => {
    expect(isRunningInstalled(windowWith(false))).toBe(false);
    expect(isRunningInstalled(windowWith(false, false))).toBe(false);
  });
});
