import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../../../../../../messages/es.json";

import { ClientStatusSection } from "./client-status-section";

function renderSection(
  status: "active" | "archived",
  action = vi.fn(async () => ({})),
) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ClientStatusSection status={status} action={action} />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("ClientStatusSection", () => {
  it("a un cliente activo le ofrece archivar", async () => {
    const action = renderSection("active");

    expect(
      screen.getByRole("heading", { name: "Archivar cliente" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Archivar" }));
    expect(action).toHaveBeenCalledOnce();
  });

  it("a un cliente archivado le ofrece reactivar", () => {
    renderSection("archived");

    expect(
      screen.getByRole("heading", { name: "Reactivar cliente" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reactivar" }),
    ).toHaveAccessibleDescription(
      "Vuelve a aparecer en la lista de activos, con todo su historial",
    );
  });

  it("muestra el error si no se ha podido guardar", async () => {
    renderSection(
      "active",
      vi.fn(async () => ({ error: "unexpected" as const })),
    );

    await userEvent.click(screen.getByRole("button", { name: "Archivar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar. Inténtalo de nuevo en unos minutos.",
    );
  });
});
