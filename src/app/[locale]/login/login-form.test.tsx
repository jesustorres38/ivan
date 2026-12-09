import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import en from "../../../../messages/en.json";
import es from "../../../../messages/es.json";

import { LoginForm } from "./login-form";

vi.mock("./actions", () => ({ signIn: vi.fn() }));

function renderForm(locale: "es" | "en" = "es") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <LoginForm heading={<h1>Login</h1>} />
    </NextIntlClientProvider>,
  );
}

describe("LoginForm", () => {
  it("tiene campos con etiqueta y autocomplete para gestores de contraseñas", () => {
    renderForm();

    const email = screen.getByLabelText("Correo electrónico");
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

  it("muestra y oculta la contraseña sin perder el autocomplete", async () => {
    const user = userEvent.setup();
    renderForm();
    const password = screen.getByLabelText("Contraseña");

    await user.click(
      screen.getByRole("button", { name: "Mostrar contraseña" }),
    );
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveAttribute("autocomplete", "current-password");

    await user.click(
      screen.getByRole("button", { name: "Ocultar contraseña" }),
    );
    expect(password).toHaveAttribute("type", "password");
  });

  it("está traducido al inglés", () => {
    renderForm("en");

    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});
