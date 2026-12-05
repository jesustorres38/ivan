import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import type { SessionFormValues } from "@/lib/sessions/schema";

import es from "../../../../../../../messages/es.json";

import { SessionForm } from "./session-form";

const defaults: SessionFormValues = {
  date: "2026-12-05",
  duration: "45",
  durationCustom: "",
  type: "",
  intensity: "",
  objective: "",
  toImprove: "",
  wentWell: "",
};

function renderForm(
  defaultValues: Partial<SessionFormValues> = {},
  action = vi.fn<(state: object, formData: FormData) => Promise<object>>(
    async () => ({}),
  ),
) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <SessionForm
        clientName="Lucía Fernández"
        today="2026-12-05"
        defaultValues={{ ...defaults, ...defaultValues }}
        lastDurationMin={45}
        closeHref="/clients"
        action={action}
      />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("SessionForm", () => {
  it("abre con la fecha de hoy y la última duración elegida", () => {
    renderForm();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Nueva sesión de Lucía Fernández",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-05");
    expect(
      screen.getByRole("group", { name: "Duración Última: 45 min" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "45 min" })).toBeChecked();
    expect(
      screen.getByRole("link", { name: "Cerrar sin guardar" }),
    ).toHaveAttribute("href", "/clients");
  });

  it("con una duración sin botón, marca Otra con los minutos escritos", () => {
    renderForm({ duration: "other", durationCustom: "75" });

    expect(screen.getByRole("radio", { name: "Otra" })).toBeChecked();
    expect(screen.getByLabelText("Duración en minutos")).toHaveValue(75);
  });

  it("el campo de minutos solo aparece con Otra", async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.queryByLabelText("Duración en minutos")).toBeNull();
    await user.click(screen.getByText("Otra"));
    expect(screen.getByLabelText("Duración en minutos")).toHaveFocus();
  });

  it("la intensidad se quita tocándola otra vez", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByText("7"));
    expect(screen.getByRole("radio", { name: "7" })).toBeChecked();
    await user.click(screen.getByText("7"));
    expect(screen.getByRole("radio", { name: "7" })).not.toBeChecked();
  });

  it("no envía sin tipo y lo explica", async () => {
    const user = userEvent.setup();
    const action = renderForm();

    await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

    expect(
      await screen.findByText("Elige el tipo de sesión."),
    ).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("con el tipo elegido, envía el formulario", async () => {
    const user = userEvent.setup();
    const action = renderForm();

    await user.click(screen.getByText("Sparring"));
    await user.type(screen.getByLabelText("Objetivo de la sesión"), "Guardia");
    await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

    await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
    const formData = action.mock.calls[0][1];
    expect(Object.fromEntries(formData)).toMatchObject({
      date: "2026-12-05",
      duration: "45",
      type: "sparring",
      objective: "Guardia",
    });
  });
});
