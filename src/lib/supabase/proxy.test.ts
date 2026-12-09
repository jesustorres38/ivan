// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { updateSession } from "./proxy";

type CookieMethods = {
  getAll: () => { name: string; value: string }[];
  setAll: (
    cookies: {
      name: string;
      value: string;
      options: Record<string, unknown>;
    }[],
    headers?: Record<string, string>,
  ) => void;
};

const getClaims = vi.fn();
let capturedOptions: {
  cookieOptions: Record<string, unknown>;
  cookies: CookieMethods;
};

// Simula @supabase/ssr: guarda las opciones y, al validar el token, "renueva" la sesión
// llamando a setAll como haría la librería real.
vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: typeof capturedOptions,
  ) => {
    capturedOptions = options;
    return { auth: { getClaims } };
  },
}));

const refreshedCookie = {
  name: "sb-127-auth-token",
  value: "token-renovado",
  options: { path: "/", sameSite: "lax", maxAge: 34560000 },
};

describe("updateSession", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    getClaims.mockReset();
  });

  it("configura las cookies de sesión como httpOnly", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    await updateSession(new NextRequest("http://localhost/es"), "es");

    expect(capturedOptions.cookieOptions).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
    });
  });

  it("valida la sesión en cada petición", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    await updateSession(new NextRequest("http://localhost/es"), "es");

    expect(getClaims).toHaveBeenCalledOnce();
  });

  it("lee las cookies de la petición", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const request = new NextRequest("http://localhost/es", {
      headers: { cookie: "sb-127-auth-token=token-actual" },
    });
    await updateSession(request, "es");

    expect(capturedOptions.cookies.getAll()).toEqual([
      { name: "sb-127-auth-token", value: "token-actual" },
    ]);
  });

  it("guarda los tokens renovados en la respuesta, sin caché", async () => {
    getClaims.mockImplementation(async () => {
      capturedOptions.cookies.setAll(
        [
          {
            ...refreshedCookie,
            options: { ...refreshedCookie.options, httpOnly: true },
          },
        ],
        {
          "Cache-Control":
            "private, no-cache, no-store, must-revalidate, max-age=0",
        },
      );
      return { data: { claims: { sub: "user-id" } }, error: null };
    });

    const response = await updateSession(
      new NextRequest("http://localhost/es"),
      "es",
    );
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(setCookie).toContain("sb-127-auth-token=token-renovado");
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it.each(["/es/clients", "/es/home", "/es/admin", "/es/clients/123"])(
    "sin sesión, %s lleva al login",
    async (path) => {
      getClaims.mockResolvedValue({ data: null, error: null });

      const response = await updateSession(
        new NextRequest(`http://localhost${path}`),
        "es",
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        "http://localhost/es/login",
      );
    },
  );

  it.each(["/es", "/es/login", "/es/access/token"])(
    "sin sesión, %s se abre",
    async (path) => {
      getClaims.mockResolvedValue({ data: null, error: null });

      const response = await updateSession(
        new NextRequest(`http://localhost${path}`),
        "es",
      );

      expect(response.headers.get("location")).toBeNull();
    },
  );

  it("con sesión, deja pasar a las rutas protegidas (el rol lo comprueba el layout)", async () => {
    getClaims.mockResolvedValue({
      data: { claims: { sub: "user-id" } },
      error: null,
    });

    const response = await updateSession(
      new NextRequest("http://localhost/es/clients"),
      "es",
    );

    expect(response.headers.get("location")).toBeNull();
  });

  it("manda al login en el idioma de la URL", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });

    const response = await updateSession(
      new NextRequest("http://localhost/en/home"),
      "en",
    );

    expect(response.headers.get("location")).toBe("http://localhost/en/login");
  });

  it("al mandar al login conserva las cookies que borran una sesión caducada", async () => {
    getClaims.mockImplementation(async () => {
      capturedOptions.cookies.setAll(
        [{ name: "sb-127-auth-token", value: "", options: { maxAge: 0 } }],
        { "Cache-Control": "private, no-store" },
      );
      return { data: null, error: null };
    });

    const response = await updateSession(
      new NextRequest("http://localhost/es/clients"),
      "es",
    );

    expect(response.headers.get("location")).toBe("http://localhost/es/login");
    expect(response.headers.get("set-cookie") ?? "").toMatch(
      /sb-127-auth-token=;.*Max-Age=0/i,
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("pasa la sesión renovada a los Server Components de la misma petición", async () => {
    getClaims.mockImplementation(async () => {
      capturedOptions.cookies.setAll([refreshedCookie]);
      return { data: null, error: null };
    });

    const response = await updateSession(
      new NextRequest("http://localhost/es"),
      "es",
    );

    // NextResponse.next({ request }) reenvía las cookies de la petición con esta cabecera
    expect(response.headers.get("x-middleware-request-cookie") ?? "").toContain(
      "sb-127-auth-token=token-renovado",
    );
  });
});
