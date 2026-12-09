import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import es from "../../../../../messages/es.json";

import { SavedNotice } from "./saved-notice";

describe("SavedNotice", () => {
  it("anuncia lo guardado, quita el parámetro de la URL y se puede cerrar", async () => {
    window.history.replaceState(
      null,
      "",
      "/clients?sessionSaved=c1&status=archived",
    );
    render(
      <NextIntlClientProvider locale="es" messages={es}>
        <SavedNotice param="sessionSaved" message="Sesión de Lucía guardada." />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Sesión de Lucía guardada.",
    );
    expect(window.location.search).toBe("?status=archived");

    await userEvent.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
