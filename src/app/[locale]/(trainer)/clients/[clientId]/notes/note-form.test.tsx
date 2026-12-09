import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../../../../../../messages/es.json";

import { NoteForm } from "./note-form";

function renderForm({
  mode = "new",
  body = "",
  action = vi.fn<(state: object, formData: FormData) => Promise<object>>(
    async () => ({}),
  ),
}: {
  mode?: "new" | "edit";
  body?: string;
  action?: (state: object, formData: FormData) => Promise<object>;
} = {}) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <NoteForm
        mode={mode}
        clientName="Lucía Fernández"
        defaultValues={{ body }}
        closeHref="/clients/c1?tab=notes"
        action={action}
      />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("NoteForm", () => {
  it("abre vacío, con el campo listo para escribir", () => {
    renderForm();

    expect(
      screen.getByRole("heading", { level: 1, name: "Nueva nota" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Para Lucía Fernández")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Esta nota aparecerá destacada en el inicio del cliente.",
      ),
    ).toBeInTheDocument();
    const body = screen.getByLabelText("Mensaje o recomendación");
    expect(body).toHaveFocus();
    expect(body).toHaveAccessibleDescription(
      "Puedes dictar el texto usando el micrófono del teclado.",
    );
    expect(
      screen.getByRole("link", { name: "Cerrar sin guardar" }),
    ).toHaveAttribute("href", "/es/clients/c1?tab=notes");
  });

  it("no envía una nota vacía y lo explica", async () => {
    const action = renderForm();

    await userEvent.type(
      screen.getByLabelText("Mensaje o recomendación"),
      "   ",
    );
    await userEvent.click(screen.getByRole("button", { name: "Guardar nota" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escribe la nota.",
    );
    expect(screen.getByLabelText("Mensaje o recomendación")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(action).not.toHaveBeenCalled();
  });

  it("envía la nota", async () => {
    const action = renderForm();

    await userEvent.type(
      screen.getByLabelText("Mensaje o recomendación"),
      "Estira al acabar",
    );
    await userEvent.click(screen.getByRole("button", { name: "Guardar nota" }));

    await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
    expect(vi.mocked(action).mock.calls[0][1].get("body")).toBe(
      "Estira al acabar",
    );
  });

  it("al editar, abre con su texto y «Guardar cambios»", () => {
    renderForm({ mode: "edit", body: "Estira al acabar" });

    expect(
      screen.getByRole("heading", { level: 1, name: "Editar nota" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Mensaje o recomendación")).toHaveValue(
      "Estira al acabar",
    );
    expect(
      screen.getByRole("button", { name: "Guardar cambios" }),
    ).toBeInTheDocument();
  });

  it("al editar, si la nota ya no existe, lo dice", async () => {
    renderForm({
      mode: "edit",
      body: "Estira",
      action: vi.fn(async () => ({ error: "notFound" })),
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esta nota ya no existe.",
    );
  });

  it("muestra en el campo el error que devuelve el servidor", async () => {
    renderForm({
      body: "Estira",
      action: vi.fn(async () => ({ fieldErrors: { body: "bodyTooLong" } })),
    });

    await userEvent.click(screen.getByRole("button", { name: "Guardar nota" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La nota es demasiado larga (máximo 5000 caracteres).",
    );
  });
});
