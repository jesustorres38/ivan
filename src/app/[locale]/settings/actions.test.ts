// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { updateLocale } from "./actions";

const getCurrentProfile = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  getCurrentProfile: () => getCurrentProfile(),
}));

const update = vi.fn();
const eq = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      if (table !== "profiles") throw new Error(`Tabla inesperada: ${table}`);
      return {
        update: (values: unknown) => {
          update(values);
          return { eq };
        },
      };
    },
  }),
}));

// redirect() de Next.js lanza una excepción para cortar el renderizado; aquí la imitamos.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

// La petición llega desde /es/settings.
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));

function form(locale: string) {
  const data = new FormData();
  data.set("locale", locale);
  return data;
}

const profile = {
  id: "user-1",
  role: "trainer",
  displayName: "Marta",
  locale: "es",
};

describe("updateLocale", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getCurrentProfile.mockResolvedValue(profile);
    eq.mockResolvedValue({ error: null });
  });

  it("guarda el idioma en el perfil y vuelve a Ajustes en ese idioma", async () => {
    await expect(updateLocale({}, form("en"))).rejects.toThrow(
      "REDIRECT:/en/settings",
    );

    expect(update).toHaveBeenCalledWith({ locale: "en" });
    expect(eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("no escribe nada si ya es su idioma", async () => {
    await expect(updateLocale({}, form("es"))).rejects.toThrow(
      "REDIRECT:/es/settings",
    );

    expect(update).not.toHaveBeenCalled();
  });

  it("rechaza un idioma que la app no tiene", async () => {
    expect(await updateLocale({}, form("fr"))).toEqual({
      error: "unexpected",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("avisa si no se puede guardar y no cambia de idioma", async () => {
    eq.mockResolvedValue({ error: { code: "42501" } });

    expect(await updateLocale({}, form("en"))).toEqual({
      error: "unexpected",
    });
  });

  it("manda al login a quien no tiene sesión", async () => {
    getCurrentProfile.mockResolvedValue(null);

    await expect(updateLocale({}, form("en"))).rejects.toThrow(
      "REDIRECT:/es/login",
    );
    expect(update).not.toHaveBeenCalled();
  });
});
