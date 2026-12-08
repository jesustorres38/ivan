// @vitest-environment node
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";

// La sesión se prueba en lib/supabase/proxy.test.ts. Aquí basta con ver qué le llega.
const updateSession = vi.fn();
vi.mock("@/lib/supabase/proxy", () => ({
  updateSession: (...args: unknown[]) => updateSession(...args),
}));

function request(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${path}`, { headers });
}

beforeEach(() => {
  updateSession.mockReset();
  updateSession.mockImplementation(async (req: NextRequest) =>
    NextResponse.next({ request: req }),
  );
});

describe("proxy", () => {
  it.each([
    ["es-ES,es;q=0.9", "/es"],
    ["en-GB,en;q=0.9", "/en"],
    // Un idioma que la app no tiene: español
    ["fr-FR,fr;q=0.9", "/es"],
  ])(
    "la primera visita va al idioma del navegador (%s → %s)",
    async (acceptLanguage, prefix) => {
      const response = await proxy(
        request("/login", { "accept-language": acceptLanguage }),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        `http://localhost${prefix}/login`,
      );
      expect(updateSession).not.toHaveBeenCalled();
    },
  );

  it("sin idioma del navegador, español", async () => {
    const response = await proxy(request("/"));

    expect(response.headers.get("location")).toBe("http://localhost/es");
  });

  it("el idioma elegido antes (cookie) gana al del navegador", async () => {
    const response = await proxy(
      request("/access/token", {
        "accept-language": "es-ES",
        cookie: "NEXT_LOCALE=en",
      }),
    );

    expect(response.headers.get("location")).toBe(
      "http://localhost/en/access/token",
    );
  });

  it("conserva la query al añadir el idioma", async () => {
    const response = await proxy(request("/home?sessions=20"));

    expect(response.headers.get("location")).toBe(
      "http://localhost/es/home?sessions=20",
    );
  });

  it("con idioma en la URL, renueva la sesión en ese idioma", async () => {
    const response = await proxy(
      request("/en/clients", { "accept-language": "es-ES" }),
    );

    expect(response.headers.get("location")).toBeNull();
    expect(updateSession).toHaveBeenCalledWith(expect.anything(), "en");
  });

  it("pasa a la app el idioma de la URL, no el que mande el navegador", async () => {
    const response = await proxy(
      request("/en/clients", { "x-next-intl-locale": "es" }),
    );

    expect(
      response.headers.get("x-middleware-request-x-next-intl-locale"),
    ).toBe("en");
  });

  it("recuerda el idioma en la cookie NEXT_LOCALE", async () => {
    const response = await proxy(request("/en/clients"));

    expect(response.headers.get("set-cookie") ?? "").toContain(
      "NEXT_LOCALE=en",
    );
  });
});
