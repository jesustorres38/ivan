// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setPassword } from "./actions";

const consumeAccessLink = vi.fn();
const releaseAccessLink = vi.fn();
vi.mock("@/lib/access-links/service", () => ({
  consumeAccessLink: (...args: unknown[]) => consumeAccessLink(...args),
  releaseAccessLink: (...args: unknown[]) => releaseAccessLink(...args),
}));

const createClientAccount = vi.fn();
vi.mock("@/lib/clients/account", () => ({
  createClientAccount: (...args: unknown[]) => createClientAccount(...args),
}));

const updateUserById = vi.fn();
const profilesUpdate = vi.fn();
const profilesUpdateEq = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { updateUserById } },
    from: (table: string) => {
      if (table !== "profiles") throw new Error(`Tabla inesperada: ${table}`);
      return {
        update: (values: unknown) => {
          profilesUpdate(values);
          return { eq: profilesUpdateEq };
        },
      };
    },
  }),
}));

const signInWithPassword = vi.fn();
const signOut = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithPassword, signOut } }),
}));

// redirect() de Next.js lanza una excepción para cortar el renderizado; aquí la imitamos.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

// Las rutas llevan el idioma de la petición (src/i18n/redirect.ts).
const getLocale = vi.fn();
vi.mock("next-intl/server", () => ({ getLocale: () => getLocale() }));

const TOKEN = "t".repeat(43);
const PASSWORD = "una-contraseña-larga";
const link = {
  id: "link-1",
  type: "recovery",
  email: "leo@ivanbcn.test",
  clientId: null,
  userId: "user-1",
  expiresAt: new Date(),
};

function form(password = PASSWORD, confirmPassword = password) {
  const data = new FormData();
  data.set("password", password);
  data.set("confirmPassword", confirmPassword);
  return data;
}

describe("setPassword", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    consumeAccessLink.mockResolvedValue({ state: "valid", link });
    updateUserById.mockResolvedValue({
      data: { user: { email: "leo@ivanbcn.test" } },
      error: null,
    });
    signInWithPassword.mockResolvedValue({ error: null });
    signOut.mockResolvedValue({ error: null });
    profilesUpdateEq.mockResolvedValue({ error: null });
    getLocale.mockResolvedValue("es");
  });

  it("guarda la contraseña, inicia sesión, cierra las demás sesiones y va al inicio", async () => {
    await expect(setPassword(TOKEN, {}, form())).rejects.toThrow(
      "REDIRECT:/es",
    );

    expect(consumeAccessLink).toHaveBeenCalledWith(expect.anything(), TOKEN);
    expect(updateUserById).toHaveBeenCalledWith("user-1", {
      password: PASSWORD,
    });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "leo@ivanbcn.test",
      password: PASSWORD,
    });
    expect(signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(releaseAccessLink).not.toHaveBeenCalled();
    // Recuperación: conserva el idioma que ya tenía
    expect(profilesUpdate).not.toHaveBeenCalled();
  });

  describe("alta de un entrenador", () => {
    const invite = { ...link, type: "invite" };

    beforeEach(() => {
      consumeAccessLink.mockResolvedValue({ state: "valid", link: invite });
    });

    it("guarda en su perfil el idioma en que activa la cuenta", async () => {
      getLocale.mockResolvedValue("en");

      await expect(setPassword(TOKEN, {}, form())).rejects.toThrow(
        "REDIRECT:/en",
      );

      expect(profilesUpdate).toHaveBeenCalledWith({ locale: "en" });
      expect(profilesUpdateEq).toHaveBeenCalledWith("id", "user-1");
    });

    it("si no se puede guardar el idioma, la cuenta se activa igualmente", async () => {
      profilesUpdateEq.mockResolvedValue({ error: { code: "XX000" } });

      await expect(setPassword(TOKEN, {}, form())).rejects.toThrow(
        "REDIRECT:/es",
      );
      expect(signInWithPassword).toHaveBeenCalled();
    });
  });

  it.each([
    ["tooShort", "corta", "corta"],
    ["mismatch", PASSWORD, `${PASSWORD}!`],
  ])(
    "con un error del formulario (%s) no gasta el enlace",
    async (error, password, confirm) => {
      await expect(
        setPassword(TOKEN, {}, form(password, confirm)),
      ).resolves.toEqual({ error });
      expect(consumeAccessLink).not.toHaveBeenCalled();
    },
  );

  it.each(["expired", "used", "revoked", "invalid"] as const)(
    "si el enlace está %s, lo dice y no cambia nada",
    async (state) => {
      consumeAccessLink.mockResolvedValue({ state });

      await expect(setPassword(TOKEN, {}, form())).resolves.toEqual({
        linkProblem: state,
      });
      expect(updateUserById).not.toHaveBeenCalled();
    },
  );

  it("si no se puede guardar la contraseña, el enlace vuelve a valer", async () => {
    updateUserById.mockResolvedValue({
      data: { user: null },
      error: { status: 500, code: "unexpected_failure" },
    });

    await expect(setPassword(TOKEN, {}, form())).resolves.toEqual({
      error: "unexpected",
    });
    expect(releaseAccessLink).toHaveBeenCalledWith(expect.anything(), "link-1");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  describe("invitación de un cliente sin cuenta", () => {
    const invite = {
      ...link,
      type: "invite",
      email: "iker@ivanbcn.test",
      userId: null,
      clientId: "client-1",
    };

    beforeEach(() => {
      consumeAccessLink.mockResolvedValue({ state: "valid", link: invite });
      createClientAccount.mockResolvedValue({
        ok: true,
        userId: "user-2",
        email: "iker@ivanbcn.test",
      });
    });

    it("crea su cuenta en el idioma de la invitación, inicia sesión y va al inicio", async () => {
      getLocale.mockResolvedValue("en");

      await expect(setPassword(TOKEN, {}, form())).rejects.toThrow(
        "REDIRECT:/en",
      );

      expect(createClientAccount).toHaveBeenCalledWith(
        expect.anything(),
        invite,
        PASSWORD,
        "en",
      );
      expect(signInWithPassword).toHaveBeenCalledWith({
        email: "iker@ivanbcn.test",
        password: PASSWORD,
      });
      expect(updateUserById).not.toHaveBeenCalled();
      // Cuenta nueva: no hay otras sesiones que cerrar
      expect(signOut).not.toHaveBeenCalled();
      expect(releaseAccessLink).not.toHaveBeenCalled();
    });

    it.each([
      ["invalid", { linkProblem: "invalid" }],
      ["emailTaken", { error: "emailTaken" }],
      ["unexpected", { error: "unexpected" }],
    ])(
      "si no se puede crear (%s), lo dice y el enlace vuelve a valer",
      async (error, expected) => {
        createClientAccount.mockResolvedValue({ ok: false, error });

        await expect(setPassword(TOKEN, {}, form())).resolves.toEqual(expected);
        expect(releaseAccessLink).toHaveBeenCalledWith(
          expect.anything(),
          "link-1",
        );
        expect(signInWithPassword).not.toHaveBeenCalled();
      },
    );
  });

  it("si la contraseña se guarda pero no se puede iniciar sesión, lleva al login", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 429 } });

    await expect(setPassword(TOKEN, {}, form())).rejects.toThrow(
      "REDIRECT:/es/login",
    );
    expect(releaseAccessLink).not.toHaveBeenCalled();
  });
});
