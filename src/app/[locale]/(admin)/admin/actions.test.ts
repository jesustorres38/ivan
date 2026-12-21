// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createTrainerAction,
  deleteTrainerAction,
  generateLinkAction,
} from "./actions";

const requireRole = vi.fn();
vi.mock("server-only", () => ({}));

vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRole(...args),
}));

const createTrainer = vi.fn();
vi.mock("@/lib/admin/trainers", () => ({
  createTrainer: (...args: unknown[]) => createTrainer(...args),
}));

const deleteTrainerAccount = vi.fn();
vi.mock("@/lib/accounts/delete", () => ({
  deleteTrainerAccount: (...args: unknown[]) => deleteTrainerAccount(...args),
}));

const createAccessLink = vi.fn();
vi.mock("@/lib/access-links/service", () => ({
  createAccessLink: (...args: unknown[]) => createAccessLink(...args),
}));

const maybeSingle = vi.fn();
const getUserById = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { getUserById } },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => refresh() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "https://ivanbcn.netlify.app" }),
}));

const TOKEN = "t".repeat(43);

function form(displayName: string, email: string) {
  const data = new FormData();
  data.set("displayName", displayName);
  data.set("email", email);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  requireRole.mockResolvedValue({ id: "admin-id", role: "admin" });
  createAccessLink.mockResolvedValue({ id: "link-1", token: TOKEN });
});

describe("createTrainerAction", () => {
  it("solo la puede usar el admin", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/clients"));

    await expect(
      createTrainerAction({}, form("Ana", "ana@ivanbcn.test")),
    ).rejects.toThrow("REDIRECT");
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(createTrainer).not.toHaveBeenCalled();
  });

  it("crea el entrenador y devuelve su enlace de alta listo para compartir", async () => {
    createTrainer.mockResolvedValue({
      ok: true,
      trainer: {
        id: "t1",
        displayName: "Ana Prueba",
        email: "ana@ivanbcn.test",
        locale: "es",
      },
    });

    const state = await createTrainerAction(
      {},
      form("  Ana Prueba ", " Ana@IvanBCN.test "),
    );

    expect(createTrainer).toHaveBeenCalledWith(expect.anything(), {
      displayName: "Ana Prueba",
      email: "ana@ivanbcn.test",
    });
    expect(createAccessLink).toHaveBeenCalledWith(expect.anything(), {
      type: "invite",
      email: "ana@ivanbcn.test",
      userId: "t1",
    });
    const url = `https://ivanbcn.netlify.app/access/${TOKEN}`;
    expect(state).toEqual({
      link: {
        type: "invite",
        trainerName: "Ana Prueba",
        url,
        message: `Hola Ana, aquí tienes tu enlace para activar tu cuenta de entrenador en ivanbcn: ${url} (caduca en 7 días)`,
      },
    });
    expect(refresh).toHaveBeenCalled();
  });

  it.each([
    ["", "ana@ivanbcn.test"],
    ["Ana", "no-es-un-email"],
  ])(
    "rechaza datos no válidos (%j, %j) y los conserva",
    async (name, email) => {
      expect(await createTrainerAction({}, form(name, email))).toEqual({
        error: "invalid",
        values: { displayName: name, email },
      });
      expect(createTrainer).not.toHaveBeenCalled();
    },
  );

  it("avisa si el email ya existe", async () => {
    createTrainer.mockResolvedValue({ ok: false, error: "emailTaken" });

    expect(
      await createTrainerAction({}, form("Ana", "marta@ivanbcn.test")),
    ).toMatchObject({ error: "emailTaken" });
  });
});

describe("generateLinkAction", () => {
  function trainer(overrides: Record<string, unknown> = {}) {
    maybeSingle.mockResolvedValue({
      data: {
        id: "t1",
        display_name: "Sam Smith",
        locale: "en",
        role: "trainer",
        ...overrides,
      },
    });
    getUserById.mockResolvedValue({
      data: { user: { email: "sam@ivanbcn.test" } },
    });
  }

  it("genera la recuperación con el mensaje en el idioma del entrenador", async () => {
    trainer();

    const state = await generateLinkAction("t1", "recovery");

    expect(createAccessLink).toHaveBeenCalledWith(expect.anything(), {
      type: "recovery",
      email: "sam@ivanbcn.test",
      userId: "t1",
    });
    expect(state.link?.message).toBe(
      `Hi Sam, here is your link to set a new password on ivanbcn: https://ivanbcn.netlify.app/access/${TOKEN} (expires in 24 hours)`,
    );
  });

  it("solo la puede usar el admin", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(generateLinkAction("t1", "recovery")).rejects.toThrow(
      "REDIRECT",
    );
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("no genera enlaces para quien no es entrenador", async () => {
    trainer({ role: "client" });

    expect(await generateLinkAction("t1", "recovery")).toEqual({
      error: "unexpected",
    });
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("si falla al crear el enlace, lo dice", async () => {
    trainer();
    createAccessLink.mockRejectedValue(new Error("fallo"));

    expect(await generateLinkAction("t1", "invite")).toEqual({
      error: "unexpected",
    });
  });
});

describe("deleteTrainerAction", () => {
  const TRAINER_ID = "a0000000-0000-4000-8000-000000000002";

  it("solo la puede usar el admin", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/clients"));

    await expect(deleteTrainerAction(TRAINER_ID)).rejects.toThrow("REDIRECT");
    expect(deleteTrainerAccount).not.toHaveBeenCalled();
  });

  it("rechaza un id que no es un uuid", async () => {
    await expect(deleteTrainerAction("x")).resolves.toEqual({
      error: "notFound",
    });
    expect(deleteTrainerAccount).not.toHaveBeenCalled();
  });

  it("borra al entrenador y refresca la lista", async () => {
    deleteTrainerAccount.mockResolvedValue({ ok: true });

    await expect(deleteTrainerAction(TRAINER_ID)).resolves.toEqual({});
    expect(deleteTrainerAccount).toHaveBeenCalledWith(
      expect.anything(),
      TRAINER_ID,
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("devuelve el error sin refrescar si falla", async () => {
    deleteTrainerAccount.mockResolvedValue({ ok: false, error: "unexpected" });

    await expect(deleteTrainerAction(TRAINER_ID)).resolves.toEqual({
      error: "unexpected",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
