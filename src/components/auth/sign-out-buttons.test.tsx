import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import es from "../../../messages/es.json";

import { SignOutButtons } from "./sign-out-buttons";

const { signOut, signOutEverywhere } = vi.hoisted(() => ({
  signOut: vi.fn(),
  signOutEverywhere: vi.fn(),
}));

vi.mock("@/lib/auth/sign-out", () => ({ signOut, signOutEverywhere }));

function renderButtons(locale: "es" | "en" = "es") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <SignOutButtons />
    </NextIntlClientProvider>,
  );
}

describe("SignOutButtons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cierra la sesión de este dispositivo", async () => {
    renderButtons();

    await userEvent.click(
      screen.getByRole("button", { name: "Cerrar sesión" }),
    );

    expect(signOut).toHaveBeenCalledOnce();
    expect(signOutEverywhere).not.toHaveBeenCalled();
  });

  it("explica cuándo cerrar en todos los dispositivos", () => {
    renderButtons();

    expect(
      screen.getByRole("button", {
        name: "Cerrar sesión en todos los dispositivos",
      }),
    ).toHaveAccessibleDescription(/Si has perdido el móvil/);
  });

  it("avisa si no se ha podido cerrar en todos los dispositivos", async () => {
    signOutEverywhere.mockResolvedValue({ error: "unexpected" });
    renderButtons();

    await userEvent.click(
      screen.getByRole("button", {
        name: "Cerrar sesión en todos los dispositivos",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido cerrar la sesión en todos los dispositivos",
    );
  });

  it("tiene los textos en inglés", () => {
    renderButtons("en");

    expect(
      screen.getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out of all devices" }),
    ).toBeInTheDocument();
  });
});
