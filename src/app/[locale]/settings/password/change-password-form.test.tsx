import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import es from "../../../../../messages/es.json";

import { ChangePasswordForm } from "./change-password-form";

const { changePassword } = vi.hoisted(() => ({ changePassword: vi.fn() }));

vi.mock("./actions", () => ({ changePassword }));

function renderForm() {
  return render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ChangePasswordForm email="marta@ivanbcn.test" />
    </NextIntlClientProvider>,
  );
}

async function fill(current: string, password: string, confirm = password) {
  await userEvent.type(screen.getByLabelText("Contraseña actual"), current);
  await userEvent.type(screen.getByLabelText("Nueva contraseña"), password);
  await userEvent.type(
    screen.getByLabelText("Confirmar nueva contraseña"),
    confirm,
  );
}

describe("ChangePasswordForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    changePassword.mockResolvedValue({});
  });

  it("prepara los campos para el gestor de contraseñas", () => {
    const { container } = renderForm();

    expect(screen.getByLabelText("Contraseña actual")).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
    expect(screen.getByLabelText("Nueva contraseña")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(container.querySelector('input[name="username"]')).toHaveValue(
      "marta@ivanbcn.test",
    );
  });

  it("envía la actual y la nueva", async () => {
    renderForm();
    await fill("la-de-antes", "una-contraseña-nueva");

    await userEvent.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );

    const data = changePassword.mock.calls[0][1] as FormData;
    expect(data.get("currentPassword")).toBe("la-de-antes");
    expect(data.get("password")).toBe("una-contraseña-nueva");
    expect(data.get("confirmPassword")).toBe("una-contraseña-nueva");
  });

  it("señala la contraseña actual si no es correcta y conserva lo escrito", async () => {
    changePassword.mockResolvedValue({ error: "wrongCurrent" });
    renderForm();
    await fill("incorrecta", "una-contraseña-nueva");

    await userEvent.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );

    const current = screen.getByLabelText("Contraseña actual");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La contraseña actual no es correcta.",
    );
    expect(current).toHaveAttribute("aria-invalid", "true");
    expect(current).toHaveAccessibleDescription(
      "La contraseña actual no es correcta.",
    );
    expect(screen.getByLabelText("Nueva contraseña")).toHaveValue(
      "una-contraseña-nueva",
    );
  });

  it("explica el mínimo de 12 caracteres junto a la nueva", async () => {
    changePassword.mockResolvedValue({ error: "tooShort" });
    renderForm();
    await fill("la-de-antes", "corta");

    await userEvent.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );

    expect(
      await screen.findByText(
        "La contraseña debe tener al menos 12 caracteres.",
      ),
    ).toBeVisible();
    expect(screen.getByLabelText("Nueva contraseña")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("muestra y oculta cada contraseña por separado", async () => {
    renderForm();

    await userEvent.click(
      screen.getByRole("button", { name: "Mostrar contraseña actual" }),
    );

    expect(screen.getByLabelText("Contraseña actual")).toHaveAttribute(
      "type",
      "text",
    );
    expect(screen.getByLabelText("Nueva contraseña")).toHaveAttribute(
      "type",
      "password",
    );
  });
});
