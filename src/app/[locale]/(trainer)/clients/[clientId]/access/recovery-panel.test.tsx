import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import en from "../../../../../../../messages/en.json";
import es from "../../../../../../../messages/es.json";

import type { RecoveryState } from "./actions";
import { RecoveryPanel } from "./recovery-panel";

const url = `https://ivanbcn.netlify.app/access/${"t".repeat(43)}`;
const message = `Hola Lucía, aquí tienes tu enlace para crear una nueva contraseña en ivanbcn: ${url} (caduca en 24 horas)`;

function renderPanel({
  result = { link: { url, message } },
  hasPending = false,
  locale = "es",
}: {
  result?: RecoveryState;
  hasPending?: boolean;
  locale?: "es" | "en";
} = {}) {
  const action = vi.fn(async () => result);
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <RecoveryPanel
        clientName="Lucía Fernández"
        hasPending={hasPending}
        action={action}
      />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("RecoveryPanel", () => {
  it("genera la recuperación y la muestra con Copiar y WhatsApp", async () => {
    const action = renderPanel();

    await userEvent.click(
      screen.getByRole("button", { name: "Generar recuperación (24 h)" }),
    );

    expect(action).toHaveBeenCalledOnce();
    const link = await screen.findByRole("group", {
      name: "Recuperación de Lucía Fernández",
    });
    expect(link).toHaveTextContent("Caduca en 24 horas");
    expect(screen.getByLabelText("Enlace")).toHaveValue(url);
    expect(screen.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
      "href",
      `https://wa.me/?text=${encodeURIComponent(message)}`,
    );
    expect(
      screen.getByRole("button", {
        name: "Generar otro enlace de recuperación",
      }),
    ).toBeInTheDocument();
  });

  it("si ya tiene uno pendiente, el botón dice que genera otro", () => {
    renderPanel({ hasPending: true });
    expect(
      screen.getByRole("button", {
        name: "Generar otro enlace de recuperación",
      }),
    ).toBeInTheDocument();
  });

  it("muestra el error sin enlace", async () => {
    renderPanel({ result: { error: "noAccount" } });

    await userEvent.click(
      screen.getByRole("button", { name: "Generar recuperación (24 h)" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Todavía no tiene cuenta",
    );
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("en inglés", () => {
    renderPanel({ locale: "en" });
    expect(
      screen.getByRole("button", { name: "Generate reset link (24 h)" }),
    ).toBeInTheDocument();
  });
});
