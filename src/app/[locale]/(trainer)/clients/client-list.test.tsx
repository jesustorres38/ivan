import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import es from "../../../../../messages/es.json";

import { ClientList, type ClientListItem } from "./client-list";

const clients: ClientListItem[] = [
  {
    id: "c1",
    name: "Lucía Fernández",
    status: "active",
    level: "Intermedio",
    lastSession: "Última: Hoy",
  },
  {
    id: "c2",
    name: "Javier Ortega",
    status: "active",
    level: "Principiante",
    lastSession: "Sin sesiones",
  },
  {
    id: "c3",
    name: "Pablo Luque",
    status: "archived",
    level: "Avanzado",
    lastSession: "Última: 12 mar 2026",
  },
];

function renderList(items = clients, initialStatus?: "active" | "archived") {
  return render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ClientList clients={items} initialStatus={initialStatus} />
    </NextIntlClientProvider>,
  );
}

const names = () =>
  screen
    .queryAllByRole("listitem")
    .map((item) => within(item).getAllByRole("link")[0].textContent);

describe("ClientList", () => {
  it("muestra los activos con su nivel, su última sesión y el botón de nueva sesión", () => {
    renderList();

    expect(names()).toEqual(["Lucía Fernández", "Javier Ortega"]);
    expect(screen.getByText("Intermedio · Última: Hoy")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Lucía Fernández" }),
    ).toHaveAttribute("href", "/es/clients/c1");
    expect(
      screen.getByRole("link", { name: "Nueva sesión de Lucía Fernández" }),
    ).toHaveAttribute("href", "/es/clients/c1/sessions/new");
  });

  it("cambia a los archivados con el filtro, que indica cuál está activo", async () => {
    const user = userEvent.setup();
    renderList();

    const active = screen.getByRole("button", { name: "Activos (2)" });
    const archived = screen.getByRole("button", { name: "Archivados (1)" });
    expect(active).toHaveAttribute("aria-pressed", "true");

    await user.click(archived);

    expect(archived).toHaveAttribute("aria-pressed", "true");
    expect(active).toHaveAttribute("aria-pressed", "false");
    expect(names()).toEqual(["Pablo Luque"]);
  });

  it("busca por nombre sin tener en cuenta mayúsculas ni acentos", async () => {
    const user = userEvent.setup();
    renderList();

    await user.type(
      screen.getByRole("searchbox", { name: "Buscar clientes por nombre" }),
      "LUCIA",
    );

    expect(names()).toEqual(["Lucía Fernández"]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "1 cliente encontrado",
    );
    // Los contadores también siguen la búsqueda
    expect(
      screen.getByRole("button", { name: "Archivados (0)" }),
    ).toBeInTheDocument();
  });

  it("explica que no hay resultados", async () => {
    const user = userEvent.setup();
    renderList();

    await user.type(screen.getByRole("searchbox"), "zz");

    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(
      screen.getByText("Ningún cliente coincide con «zz»."),
    ).toBeInTheDocument();
  });

  it("explica que no hay archivados", async () => {
    const user = userEvent.setup();
    renderList(clients.filter((client) => client.status === "active"));

    await user.click(screen.getByRole("button", { name: "Archivados (0)" }));

    expect(
      screen.getByText(/No tienes clientes archivados/),
    ).toBeInTheDocument();
  });

  it("sin clientes, invita a crear el primero", () => {
    renderList([]);

    expect(
      screen.getByRole("heading", { name: "Todavía no tienes clientes" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nuevo cliente" })).toHaveAttribute(
      "href",
      "/es/clients/new",
    );
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("entra con el filtro de archivados si se pide (p. ej. justo después de archivar)", () => {
    renderList(clients, "archived");

    expect(names()).toEqual(["Pablo Luque"]);
    expect(
      screen.getByRole("button", { name: "Archivados (1)" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("guarda el filtro en la URL para volver atrás a la misma vista", async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(screen.getByRole("button", { name: "Archivados (1)" }));
    expect(window.location.search).toBe("?status=archived");

    await user.click(screen.getByRole("button", { name: /^Activos/ }));
    expect(window.location.search).toBe("");
  });
});
