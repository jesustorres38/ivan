import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../../../../../../../../messages/es.json";

import { DeleteNoteButton } from "./delete-note-button";

function renderButton(action = vi.fn<() => Promise<object>>(async () => ({}))) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <DeleteNoteButton action={action} />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("DeleteNoteButton", () => {
  it("pide confirmación antes de borrar", async () => {
    const action = renderButton();

    await userEvent.click(screen.getByRole("button", { name: "Borrar nota" }));

    const dialog = await screen.findByRole("alertdialog", {
      name: "¿Borrar esta nota?",
    });
    expect(dialog).toHaveAccessibleDescription(
      "Se borrará para siempre y el cliente dejará de verla.",
    );
    expect(action).not.toHaveBeenCalled();
  });

  it("Cancelar cierra sin borrar", async () => {
    const action = renderButton();

    await userEvent.click(screen.getByRole("button", { name: "Borrar nota" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancelar" }),
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("al confirmar, borra; si falla, lo dice", async () => {
    const action = renderButton(vi.fn(async () => ({ error: "notFound" })));

    await userEvent.click(screen.getByRole("button", { name: "Borrar nota" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Borrar" }),
    );

    expect(action).toHaveBeenCalledOnce();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esta nota ya no existe.",
    );
  });
});
