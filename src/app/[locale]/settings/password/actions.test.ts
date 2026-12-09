// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { changePassword } from "./actions";

const getCurrentProfile = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  getCurrentProfile: () => getCurrentProfile(),
}));

const updateUser = vi.fn();
const signOut = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { updateUser, signOut } }),
}));

// redirect() de Next.js lanza una excepción para cortar el renderizado; aquí la imitamos.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

// Las rutas llevan el idioma de la petición (src/i18n/redirect.ts).
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));

const CURRENT = "la-contraseña-de-antes";
const NEW = "una-contraseña-nueva";

function form(
  currentPassword = CURRENT,
  password = NEW,
  confirmPassword = password,
) {
  const data = new FormData();
  data.set("currentPassword", currentPassword);
  data.set("password", password);
  data.set("confirmPassword", confirmPassword);
  return data;
}

describe("changePassword", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getCurrentProfile.mockResolvedValue({ id: "user-1", role: "trainer" });
    updateUser.mockResolvedValue({ data: {}, error: null });
    signOut.mockResolvedValue({ error: null });
  });

  it("cambia la contraseña con la actual, cierra las demás sesiones y vuelve a Ajustes con aviso", async () => {
    await expect(changePassword({}, form())).rejects.toThrow(
      "REDIRECT:/es/settings?passwordChanged=1",
    );

    expect(updateUser).toHaveBeenCalledWith({
      password: NEW,
      current_password: CURRENT,
    });
    expect(signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it.each([
    ["currentRequired", form("")],
    ["tooShort", form(CURRENT, "once-caract")],
    ["mismatch", form(CURRENT, NEW, `${NEW}!`)],
  ])(
    "no llama a Supabase si el formulario no es válido (%s)",
    async (error, data) => {
      expect(await changePassword({}, data)).toEqual({ error });
      expect(updateUser).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["current_password_invalid", 400, "wrongCurrent"],
    ["current_password_required", 400, "wrongCurrent"],
    ["same_password", 422, "samePassword"],
    ["weak_password", 422, "tooShort"],
    ["over_request_rate_limit", 429, "rateLimited"],
    ["unexpected_failure", 500, "unexpected"],
  ])(
    "traduce el error %s de Supabase y no cierra sesiones",
    async (code, status, error) => {
      updateUser.mockResolvedValue({ data: {}, error: { code, status } });

      expect(await changePassword({}, form())).toEqual({ error });
      expect(signOut).not.toHaveBeenCalled();
    },
  );

  it("si no se pueden cerrar las demás sesiones, la contraseña sigue cambiada", async () => {
    signOut.mockResolvedValue({ error: { status: 500 } });

    await expect(changePassword({}, form())).rejects.toThrow(
      "REDIRECT:/es/settings?passwordChanged=1",
    );
  });

  it("manda al login a quien no tiene sesión", async () => {
    getCurrentProfile.mockResolvedValue(null);

    await expect(changePassword({}, form())).rejects.toThrow(
      "REDIRECT:/es/login",
    );
    expect(updateUser).not.toHaveBeenCalled();
  });
});
