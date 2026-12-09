// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signIn } from "./actions";

const signInWithPassword = vi.fn();
const signOut = vi.fn();
const maybeSingle = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { signInWithPassword, signOut },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

// redirect() de Next.js lanza una excepción para cortar el renderizado; aquí la imitamos.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

// La petición llega en español; tras el login manda el idioma del perfil.
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));

function form(email: string, password: string) {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
}

const user = { id: "user-id" };

describe("signIn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each([
    ["trainer", "/clients"],
    ["client", "/home"],
    ["admin", "/admin"],
  ])("lleva al %s a su pantalla de inicio (%s)", async (role, path) => {
    signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    maybeSingle.mockResolvedValue({ data: { role, locale: "es" } });

    await expect(
      signIn({}, form("a@ivanbcn.test", "contraseña-larga")),
    ).rejects.toThrow(`REDIRECT:/es${path}`);
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "a@ivanbcn.test",
      password: "contraseña-larga",
    });
  });

  it("lleva al idioma guardado en el perfil aunque la URL esté en otro", async () => {
    signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    maybeSingle.mockResolvedValue({ data: { role: "trainer", locale: "en" } });

    await expect(
      signIn({}, form("a@ivanbcn.test", "contraseña-larga")),
    ).rejects.toThrow("REDIRECT:/en/clients");
  });

  it("da el error genérico si las credenciales no son válidas y conserva el email", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { status: 400, code: "invalid_credentials" },
    });

    expect(await signIn({}, form("a@ivanbcn.test", "incorrecta"))).toEqual({
      error: "invalidCredentials",
      email: "a@ivanbcn.test",
    });
  });

  it("da el mismo error genérico con un email mal escrito, sin llamar a Supabase", async () => {
    expect(await signIn({}, form("no-es-un-email", "x"))).toEqual({
      error: "invalidCredentials",
      email: "no-es-un-email",
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("da el mismo error genérico si falta la contraseña", async () => {
    expect((await signIn({}, form("a@ivanbcn.test", ""))).error).toBe(
      "invalidCredentials",
    );
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("avisa de que hay demasiados intentos", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { status: 429, code: "over_request_rate_limit" },
    });

    expect((await signIn({}, form("a@ivanbcn.test", "x"))).error).toBe(
      "rateLimited",
    );
  });

  it("da un error inesperado si Supabase falla", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { status: 500, code: "unexpected_failure" },
    });

    expect((await signIn({}, form("a@ivanbcn.test", "x"))).error).toBe(
      "unexpected",
    );
  });

  it("cierra la sesión si la cuenta no tiene perfil", async () => {
    signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    maybeSingle.mockResolvedValue({ data: null });

    expect(
      (await signIn({}, form("a@ivanbcn.test", "contraseña-larga"))).error,
    ).toBe("unexpected");
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
