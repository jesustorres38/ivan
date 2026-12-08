import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import es from "../../../../../../messages/es.json";

import { ClientDetailTabs, type ClientDetailTab } from "./client-detail-tabs";

function renderTabs(initialTab: ClientDetailTab = "history") {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ClientDetailTabs
        initialTab={initialTab}
        sessionCount={3}
        noteCount={2}
        history={<p>Lista de sesiones</p>}
        notes={<p>Lista de notas</p>}
      />
    </NextIntlClientProvider>,
  );
}

describe("ClientDetailTabs", () => {
  it("abre el historial, con los contadores en las pestañas", () => {
    renderTabs();

    expect(
      screen.getByRole("tablist", { name: "Historial y notas" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Historial (3)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Lista de sesiones");
  });

  it("cambia a Notas con el teclado y lo guarda en la URL", async () => {
    const user = userEvent.setup();
    renderTabs();

    await user.click(screen.getByRole("tab", { name: "Historial (3)" }));
    await user.keyboard("{ArrowRight}{Enter}");

    expect(screen.getByRole("tab", { name: "Notas (2)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Lista de notas");
    expect(window.location.search).toBe("?tab=notes");

    await user.click(screen.getByRole("tab", { name: "Historial (3)" }));
    expect(window.location.search).toBe("");
  });

  it("puede entrar directamente en Notas", () => {
    renderTabs("notes");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Lista de notas");
  });
});
