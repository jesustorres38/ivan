import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../../../../messages/es.json";

import type { ClientFormState } from "./actions";
import { ClientForm } from "./client-form";

const empty = { name: "", email: "", level: "beginner", goal: "" } as const;

function renderForm(
  action: (state: ClientFormState, data: FormData) => Promise<ClientFormState>,
  mode: "create" | "edit" = "create",
  defaultValues = empty,
) {
  return render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ClientForm mode={mode} action={action} defaultValues={defaultValues} />
    </NextIntlClientProvider>,
  );
}

describe("ClientForm", () => {
  it("valida en el navegador sin llamar al servidor", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => ({}));
    renderForm(action);

    await user.type(screen.getByLabelText("Correo electrónico"), "no-vale");
    await user.click(screen.getByRole("button", { name: "Guardar cliente" }));

    expect(
      await screen.findByText("Escribe el nombre del cliente."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Revisa el correo electrónico."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre completo")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Nombre completo")).toHaveFocus();
    expect(action).not.toHaveBeenCalled();
  });

  it("envía los datos del formulario, con el nivel elegido", async () => {
    const user = userEvent.setup();
    const action = vi.fn<
      (state: ClientFormState, data: FormData) => Promise<ClientFormState>
    >(async () => ({}));
    renderForm(action);

    await user.type(screen.getByLabelText("Nombre completo"), "Elena Morales");
    await user.click(screen.getByRole("radio", { name: "Avanzado" }));
    await user.click(screen.getByRole("button", { name: "Guardar cliente" }));

    await waitFor(() => expect(action).toHaveBeenCalledOnce());
    const data = action.mock.calls[0][1];
    expect(Object.fromEntries(data)).toEqual({
      name: "Elena Morales",
      email: "",
      level: "advanced",
      goal: "",
    });
  });

  it("muestra en su campo el email repetido que detecta el servidor", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async (): Promise<ClientFormState> => ({
      fieldErrors: { email: "emailTaken" },
    }));
    renderForm(action);

    await user.type(screen.getByLabelText("Nombre completo"), "Ana");
    await user.type(screen.getByLabelText("Correo electrónico"), "ana@x.com");
    await user.click(screen.getByRole("button", { name: "Guardar cliente" }));

    expect(
      await screen.findByText(
        "Ya tienes un cliente con este correo electrónico.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Correo electrónico")).toHaveFocus();
  });

  it("al editar, empieza con los datos del cliente", () => {
    renderForm(vi.fn(), "edit", {
      name: "Lucía",
      email: "lucia@x.com",
      level: "intermediate",
      goal: "Competir",
    } as never);

    expect(
      screen.getByRole("heading", { name: "Editar cliente" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre completo")).toHaveValue("Lucía");
    expect(screen.getByRole("radio", { name: "Intermedio" })).toBeChecked();
    expect(screen.getByLabelText("Objetivo general")).toHaveValue("Competir");
  });
});
