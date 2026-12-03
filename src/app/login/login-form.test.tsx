import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import es from "../../../messages/es.json";

import { LoginForm } from "./login-form";

vi.mock("./actions", () => ({ signIn: vi.fn() }));

function renderForm(locale: "es" | "en" = "es") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <LoginForm />
    </NextIntlClientProvider>,
  );
}

describe("LoginForm", () => {
  it("tiene campos con etiqueta y autocomplete para gestores de contraseñas", () => {
    renderForm();

    const email = screen.getByLabelText("Email");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("autocomplete", "username");
    expect(email).toBeRequired();

    const password = screen.getByLabelText("Contraseña");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "current-password");
    expect(password).toBeRequired();
  });

  it("muestra el botón de entrar y la ayuda para recuperar la contraseña", () => {
    renderForm();

    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
    expect(
      screen.getByText("¿Has olvidado tu contraseña?"),
    ).toBeInTheDocument();
  });

  it("está traducido al inglés", () => {
    renderForm("en");

    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});
