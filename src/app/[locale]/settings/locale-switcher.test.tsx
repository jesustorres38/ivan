import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../../messages/en.json";
import es from "../../../../messages/es.json";

import { LocaleSwitcher } from "./locale-switcher";

const { updateLocale } = vi.hoisted(() => ({ updateLocale: vi.fn() }));

vi.mock("./actions", () => ({ updateLocale }));

function renderSwitcher(locale: "es" | "en" = "es") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
    >
      <LocaleSwitcher />
    </NextIntlClientProvider>,
  );
}

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateLocale.mockResolvedValue({});
  });

  it("marca el idioma actual", () => {
    renderSwitcher("en");

    const group = screen.getByRole("group", { name: "Language" });
    expect(group).toHaveAccessibleDescription(
      /^Available in Spanish and English/,
    );
    expect(screen.getByRole("button", { name: "English, EN" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Español, ES" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("anuncia cada idioma en su propio idioma, con el código visible", () => {
    renderSwitcher();

    expect(screen.getByRole("button", { name: "English, EN" })).toHaveAttribute(
      "lang",
      "en",
    );
    expect(
      screen.getByRole("button", { name: "Español, ES" }),
    ).toHaveTextContent("ES");
  });

  it("envía el idioma elegido", async () => {
    renderSwitcher();

    await userEvent.click(screen.getByRole("button", { name: "English, EN" }));

    expect(updateLocale).toHaveBeenCalledOnce();
    const formData = updateLocale.mock.calls[0][1] as FormData;
    expect(formData.get("locale")).toBe("en");
  });

  it("avisa si no se ha podido cambiar", async () => {
    updateLocale.mockResolvedValue({ error: "unexpected" });
    renderSwitcher();

    await userEvent.click(screen.getByRole("button", { name: "English, EN" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido cambiar el idioma",
    );
  });
});
