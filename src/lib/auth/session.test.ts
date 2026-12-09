// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { homePathByRole, type UserRole } from "./roles";
import { requireRole } from "./session";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));

const getClaims = vi.fn();
const getUser = vi.fn();
const maybeSingle = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims, getUser },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

// redirect() de Next.js lanza una excepción para cortar el renderizado; aquí la imitamos.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

// Las rutas llevan el idioma de la petición (src/i18n/redirect.ts).
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));

const roles: UserRole[] = ["admin", "trainer", "client"];

function signedInAs(role: UserRole) {
  getClaims.mockResolvedValue({ data: { claims: { sub: "user-id" } } });
  getUser.mockResolvedValue({
    data: { user: { id: "user-id", email: "a@ivanbcn.test" } },
  });
  maybeSingle.mockResolvedValue({
    data: { id: "user-id", role, display_name: "Nombre", locale: "en" },
  });
}

describe("requireRole", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe.each(roles)("en la zona de %s", (zone) => {
    it("deja pasar a su rol", async () => {
      signedInAs(zone);

      await expect(requireRole(zone)).resolves.toEqual({
        id: "user-id",
        role: zone,
        displayName: "Nombre",
        email: "a@ivanbcn.test",
        locale: "en",
      });
    });

    it.each(roles.filter((role) => role !== zone))(
      "manda al %s a su pantalla de inicio",
      async (role) => {
        signedInAs(role);

        await expect(requireRole(zone)).rejects.toThrow(
          `REDIRECT:/es${homePathByRole[role]}`,
        );
      },
    );

    it("manda al login a quien no tiene sesión", async () => {
      getClaims.mockResolvedValue({ data: null });

      await expect(requireRole(zone)).rejects.toThrow("REDIRECT:/es/login");
      expect(maybeSingle).not.toHaveBeenCalled();
    });

    it("manda al login a una cuenta sin perfil", async () => {
      signedInAs(zone);
      maybeSingle.mockResolvedValue({ data: null });

      await expect(requireRole(zone)).rejects.toThrow("REDIRECT:/es/login");
    });

    it("manda al login si la sesión se cerró desde otro dispositivo", async () => {
      // El token sigue siendo válido (getClaims), pero el servidor de Auth ya no conoce la sesión
      signedInAs(zone);
      getUser.mockResolvedValue({
        data: { user: null },
        error: { status: 403, code: "session_not_found" },
      });

      await expect(requireRole(zone)).rejects.toThrow("REDIRECT:/es/login");
    });
  });
});
