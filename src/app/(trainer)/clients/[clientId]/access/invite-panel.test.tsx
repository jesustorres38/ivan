import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../../../../../messages/es.json";

import { InvitePanel } from "./invite-panel";

const url = `https://ivanbcn.netlify.app/access/${"t".repeat(43)}`;
const message = `Hola Nora, …\nHi Nora, …\n${url}`;

function renderPanel(
  action = vi.fn<() => Promise<object>>(async () => ({
    link: { url, message },
  })),
  hasPrevious = false,
) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <InvitePanel
        clientName="Nora Vidal"
        hasPrevious={hasPrevious}
        action={action}
      />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("InvitePanel", () => {
  it("genera la invitación y la muestra con Copiar y WhatsApp", async () => {
    const action = renderPanel();

    await userEvent.click(
      screen.getByRole("button", { name: "Generar invitación" }),
    );

    expect(action).toHaveBeenCalledOnce();
    const link = await screen.findByRole("group", {
      name: "Invitación de Nora Vidal",
    });
    expect(link).toHaveTextContent("Caduca en 7 días");
    expect(screen.getByLabelText("Enlace")).toHaveValue(url);
    expect(screen.getByRole("button", { name: "Copiar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
      "href",
      `https://wa.me/?text=${encodeURIComponent(message)}`,
    );
    // Uno nuevo invalida este: el botón lo dice
    expect(
      screen.getByRole("button", { name: "Generar otro enlace" }),
    ).toBeInTheDocument();
  });

  it("si ya tenía una invitación, el botón genera otra", () => {
    renderPanel(undefined, true);
    expect(
      screen.getByRole("button", { name: "Generar otro enlace" }),
    ).toBeInTheDocument();
  });

  it("muestra el error si no se ha podido generar", async () => {
    renderPanel(vi.fn(async () => ({ error: "emailRequired" })));

    await userEvent.click(
      screen.getByRole("button", { name: "Generar invitación" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Añade su correo electrónico para invitarlo.",
    );
  });
});
