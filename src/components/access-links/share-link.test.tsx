import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import es from "../../../messages/es.json";

import { ShareLink } from "./share-link";

const url = "https://ivanbcn.netlify.app/access/abc";
const message = `Hola Ana, aquí tienes tu enlace: ${url} (caduca en 7 días)`;

function renderLink() {
  return render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ShareLink
        url={url}
        message={message}
        title="Enlace de alta de Ana"
        expiry="Caduca en 7 días"
      />
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ShareLink", () => {
  it("muestra el enlace y avisa de que solo se ve ahora", () => {
    renderLink();

    const group = screen.getByRole("group", { name: "Enlace de alta de Ana" });
    expect(group).toHaveFocus();
    expect(screen.getByLabelText("Enlace")).toHaveValue(url);
    expect(screen.getByText(/Solo se muestra ahora/)).toBeInTheDocument();
  });

  it("copia el enlace y lo anuncia", async () => {
    const user = userEvent.setup();
    renderLink();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");

    await user.click(screen.getByRole("button", { name: "Copiar" }));

    expect(writeText).toHaveBeenCalledWith(url);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Enlace copiado",
    );
    expect(screen.getByRole("button", { name: "Copiado" })).toBeInTheDocument();
  });

  it("si no puede copiar, explica cómo hacerlo a mano", async () => {
    const user = userEvent.setup();
    renderLink();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("denegado"),
    );

    await user.click(screen.getByRole("button", { name: "Copiar" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "cópialo a mano",
    );
  });

  it("abre WhatsApp con el mensaje ya escrito, en una pestaña nueva", () => {
    renderLink();

    const whatsapp = screen.getByRole("link", {
      name: /Compartir por WhatsApp/,
    });
    expect(whatsapp).toHaveAttribute(
      "href",
      `https://wa.me/?text=${encodeURIComponent(message)}`,
    );
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
  });
});
