import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { installNoticeDismissedKey } from "@/lib/pwa/platform";

import { InstallNotice } from "./install-notice";

const iPhone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const android =
  "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const desktop =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

function device(userAgent: string, { installed = false } = {}) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: installed })),
  );
}

function renderNotice(locale: "es" | "en" = "es") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <InstallNotice />
    </NextIntlClientProvider>,
  );
}

describe("InstallNotice", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("en el iPhone explica Compartir → Añadir a pantalla de inicio", () => {
    device(iPhone);
    renderNotice();

    const notice = screen.getByRole("region", {
      name: "Instala ivanbcn en tu móvil",
    });
    expect(notice).toHaveTextContent("iPhone (Safari)");
    expect(notice).toHaveTextContent(
      "Pulsa Compartir y elige Añadir a pantalla de inicio.",
    );
    expect(notice).not.toHaveTextContent("Android");
  });

  it("en Android explica el menú de Chrome, en el idioma de la app", () => {
    device(android);
    renderNotice("en");

    expect(
      screen.getByRole("region", { name: "Install ivanbcn on your phone" }),
    ).toHaveTextContent("Tap the ⋮ menu and select Install app.");
  });

  it("en Android, si Chrome lo permite, instala con un botón", async () => {
    device(android);
    renderNotice();
    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event("beforeinstallprompt"), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });

    act(() => {
      window.dispatchEvent(event);
    });
    await userEvent.click(screen.getByRole("button", { name: "Instalar" }));

    expect(prompt).toHaveBeenCalledOnce();
    // Instalada: no vuelve a salir
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(localStorage.getItem(installNoticeDismissedKey)).not.toBeNull();
  });

  it("se cierra y no vuelve a salir", async () => {
    device(iPhone);
    const { unmount } = renderNotice();

    await userEvent.click(
      screen.getByRole("button", { name: "Cerrar aviso de instalación" }),
    );

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    unmount();
    renderNotice();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("no sale si la app ya está instalada", () => {
    device(iPhone, { installed: true });
    renderNotice();

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("no sale en el ordenador", () => {
    device(desktop);
    renderNotice();

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
