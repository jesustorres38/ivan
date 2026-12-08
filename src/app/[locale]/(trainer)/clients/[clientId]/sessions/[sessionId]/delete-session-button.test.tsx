import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../../../../../../../messages/es.json";

import { DeleteSessionButton } from "./delete-session-button";

function renderButton(
  noteCount = 1,
  action = vi.fn<() => Promise<object>>(async () => ({})),
) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <DeleteSessionButton noteCount={noteCount} action={action} />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("DeleteSessionButton", () => {
  it("pide confirmación antes de borrar y avisa de que se borra su nota", async () => {
    const action = renderButton(1);

    await userEvent.click(
      screen.getByRole("button", { name: "Borrar sesión" }),
    );

    const dialog = await screen.findByRole("alertdialog", {
      name: "¿Borrar esta sesión?",
    });
    expect(dialog).toHaveAccessibleDescription(
      "Se borrará para siempre, junto con su nota.",
    );
    expect(action).not.toHaveBeenCalled();
  });

  it("sin notas, no las menciona", async () => {
    renderButton(0);

    await userEvent.click(
      screen.getByRole("button", { name: "Borrar sesión" }),
    );
    expect(await screen.findByRole("alertdialog")).toHaveAccessibleDescription(
      "Se borrará para siempre.",
    );
  });

  it("Cancelar cierra sin borrar", async () => {
    const action = renderButton();

    await userEvent.click(
      screen.getByRole("button", { name: "Borrar sesión" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancelar" }),
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("al confirmar, borra", async () => {
    const action = renderButton();

    await userEvent.click(
      screen.getByRole("button", { name: "Borrar sesión" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Borrar" }),
    );

    expect(action).toHaveBeenCalledOnce();
  });

  it("muestra el error si no se ha podido borrar", async () => {
    renderButton(
      1,
      vi.fn(async () => ({ error: "unexpected" })),
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Borrar sesión" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Borrar" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido borrar. Inténtalo de nuevo en unos minutos.",
    );
  });
});
