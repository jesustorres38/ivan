import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import en from "../../../../../messages/en.json";
import es from "../../../../../messages/es.json";

import type { SetPasswordState } from "./actions";
import { SetPasswordForm } from "./set-password-form";

vi.mock("./actions", () => ({}));

function renderForm({
  type = "recovery",
  locale = "es",
  result = {},
}: {
  type?: "invite" | "recovery";
  locale?: "es" | "en";
  result?: SetPasswordState;
} = {}) {
  const action = vi.fn(async () => result);
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <SetPasswordForm
        type={type}
        email="leo@ivanbcn.test"
        heading={<h1>Título</h1>}
        action={action}
      />
    </NextIntlClientProvider>,
  );
  return action;
}

async function submit(button: string) {
  await userEvent.type(
    screen.getByLabelText(/contraseña$/i, { selector: "#password" }),
    "una-contraseña-larga",
  );
  await userEvent.type(
    screen.getByLabelText("Confirmar contraseña"),
    "una-contraseña-larga",
  );
  await userEvent.click(screen.getByRole("button", { name: button }));
}

describe("SetPasswordForm", () => {
  it("recuperación: campos con autocomplete de contraseña nueva y el email para el gestor", () => {
    renderForm();

    const password = screen.getByLabelText("Nueva contraseña");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(password).toHaveAccessibleDescription(/Combina letras/);
    expect(screen.getByLabelText("Confirmar contraseña")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(
      document.querySelector('input[autocomplete="username"]'),
    ).toHaveValue("leo@ivanbcn.test");
    expect(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    ).toBeInTheDocument();
  });

  it("alta: muestra la cuenta y el botón de activar", () => {
    renderForm({ type: "invite" });

    expect(screen.getByText("Tu cuenta")).toBeInTheDocument();
    expect(screen.getByText("leo@ivanbcn.test")).toBeVisible();
    expect(screen.getByLabelText("Crea tu contraseña")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Activar mi cuenta" }),
    ).toBeInTheDocument();
  });

  it("muestra y oculta cada contraseña", async () => {
    renderForm();

    await userEvent.click(
      screen.getByRole("button", { name: "Mostrar contraseña" }),
    );
    expect(screen.getByLabelText("Nueva contraseña")).toHaveAttribute(
      "type",
      "text",
    );
    expect(screen.getByLabelText("Confirmar contraseña")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("marca el campo y explica el error si las contraseñas no coinciden", async () => {
    renderForm({ result: { error: "mismatch" } });

    await submit("Guardar contraseña");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Las contraseñas no coinciden.",
    );
    expect(screen.getByLabelText("Confirmar contraseña")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    // No hay que volver a escribirlas
    expect(screen.getByLabelText("Nueva contraseña")).toHaveValue(
      "una-contraseña-larga",
    );
  });

  it("si la contraseña es corta, lo explica en su campo", async () => {
    renderForm({ result: { error: "tooShort" } });

    await submit("Guardar contraseña");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "al menos 12 caracteres",
    );
    expect(screen.getByLabelText("Nueva contraseña")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("si el enlace caduca mientras estaba abierto, muestra el mensaje del enlace", async () => {
    renderForm({ result: { linkProblem: "expired" } });

    await submit("Guardar contraseña");

    expect(
      await screen.findByRole("heading", { name: "Este enlace ha caducado" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a iniciar sesión" }),
    ).toHaveAttribute("href", "/es/login");
  });

  it("tiene los textos en inglés", () => {
    renderForm({ locale: "en", type: "invite" });

    expect(screen.getByLabelText("Create your password")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Activate my account" }),
    ).toBeInTheDocument();
  });
});
