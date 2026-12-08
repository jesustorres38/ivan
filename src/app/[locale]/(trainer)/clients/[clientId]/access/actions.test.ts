// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createInviteAction,
  createRecoveryAction,
  revokeInviteAction,
} from "./actions";

vi.mock("server-only", () => ({}));

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRole(...args),
}));

const createAccessLink = vi.fn();
vi.mock("@/lib/access-links/service", () => ({
  createAccessLink: (...args: unknown[]) => createAccessLink(...args),
}));

const maybeSingle = vi.fn();
const eq = vi.fn();
const update = vi.fn();
let revokeResult: { data: unknown; error: unknown };
const supabase = {
  from: () => {
    const chain = {
      update: (...args: unknown[]) => {
        update(...args);
        return chain;
      },
      eq: (...args: unknown[]) => {
        eq(...args);
        return chain;
      },
      // Leer el cliente acaba en maybeSingle(); anular, en select("id")
      select: (columns?: string) =>
        columns === "id" ? Promise.resolve(revokeResult) : chain,
      maybeSingle,
    };
    return chain;
  },
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => supabase,
}));

const getUserById = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { getUserById } } }),
}));

const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => refresh() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "https://ivanbcn.netlify.app" }),
}));

const CLIENT_ID = "b0000000-0000-4000-8000-000000000003";
const TOKEN = "t".repeat(43);
const client = {
  name: "Nora Vidal",
  email: "nora@ivanbcn.test",
  status: "active",
  user_id: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-07T10:00:00Z") });
  vi.spyOn(console, "error").mockImplementation(() => {});
  requireRole.mockResolvedValue({ id: "trainer-1", role: "trainer" });
  maybeSingle.mockResolvedValue({ data: client, error: null });
  createAccessLink.mockResolvedValue({ id: "i1", token: TOKEN });
  revokeResult = { data: [{ id: "i1" }], error: null };
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createInviteAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));
    await expect(createInviteAction(CLIENT_ID)).rejects.toThrow(
      "REDIRECT:/home",
    );
    expect(requireRole).toHaveBeenCalledWith("trainer");
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("genera la invitación de su cliente y devuelve el enlace con el mensaje bilingüe", async () => {
    const state = await createInviteAction(CLIENT_ID);

    expect(eq).toHaveBeenCalledWith("id", CLIENT_ID);
    expect(eq).toHaveBeenCalledWith("trainer_id", "trainer-1");
    // Con el cliente del entrenador (RLS) y un minuto de margen frente al reloj de la base de datos
    expect(createAccessLink).toHaveBeenCalledWith(
      supabase,
      { type: "invite", email: "nora@ivanbcn.test", clientId: CLIENT_ID },
      new Date("2026-12-07T09:59:00Z"),
    );
    const url = `https://ivanbcn.netlify.app/access/${TOKEN}`;
    expect(state.link?.inviteId).toBe("i1");
    expect(state.link?.url).toBe(url);
    expect(state.link?.message).toMatch(/^Hola Nora, .*\nHi Nora, .*\n/);
    expect(state.link?.message.endsWith(`\n${url}`)).toBe(true);
    expect(refresh).toHaveBeenCalled();
  });

  it.each([
    ["sin correo", { email: null }, "emailRequired"],
    ["con cuenta", { user_id: "u1" }, "hasAccount"],
    ["archivado", { status: "archived" }, "archived"],
  ])("no invita a un cliente %s", async (_, change, error) => {
    maybeSingle.mockResolvedValue({
      data: { ...client, ...change },
      error: null,
    });
    await expect(createInviteAction(CLIENT_ID)).resolves.toEqual({ error });
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("un cliente que no es suyo o un id que no es uuid es notFound", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(createInviteAction(CLIENT_ID)).resolves.toEqual({
      error: "notFound",
    });
    await expect(createInviteAction("../otro")).resolves.toEqual({
      error: "notFound",
    });
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("si no se puede crear el enlace, unexpected", async () => {
    createAccessLink.mockRejectedValue(new Error("RLS"));
    await expect(createInviteAction(CLIENT_ID)).resolves.toEqual({
      error: "unexpected",
    });
  });
});

describe("revokeInviteAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));
    await expect(revokeInviteAction(CLIENT_ID)).rejects.toThrow(
      "REDIRECT:/home",
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("anula la invitación pendiente del cliente y refresca la página", async () => {
    await expect(revokeInviteAction(CLIENT_ID)).resolves.toEqual({});
    expect(update).toHaveBeenCalledWith({ status: "revoked" });
    expect(eq).toHaveBeenCalledWith("client_id", CLIENT_ID);
    expect(eq).toHaveBeenCalledWith("type", "invite");
    expect(eq).toHaveBeenCalledWith("status", "pending");
    expect(refresh).toHaveBeenCalled();
  });

  it("si no había ninguna pendiente, notFound", async () => {
    revokeResult = { data: [], error: null };
    await expect(revokeInviteAction(CLIENT_ID)).resolves.toEqual({
      error: "notFound",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("rechaza un id que no es un uuid", async () => {
    await expect(revokeInviteAction("../otro")).resolves.toEqual({
      error: "notFound",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("un error de la base de datos es unexpected", async () => {
    revokeResult = { data: null, error: { code: "42501" } };
    await expect(revokeInviteAction(CLIENT_ID)).resolves.toEqual({
      error: "unexpected",
    });
  });
});

describe("createRecoveryAction", () => {
  const withAccount = {
    name: "Lucía Fernández",
    user_id: "u1",
    account: { locale: "en" },
  };

  beforeEach(() => {
    maybeSingle.mockResolvedValue({ data: withAccount, error: null });
    getUserById.mockResolvedValue({
      data: { user: { email: "lucia@ivanbcn.test" } },
      error: null,
    });
  });

  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));
    await expect(createRecoveryAction(CLIENT_ID)).rejects.toThrow(
      "REDIRECT:/home",
    );
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("genera la recuperación de su cliente con el email de su cuenta y el mensaje en su idioma", async () => {
    const state = await createRecoveryAction(CLIENT_ID);

    expect(eq).toHaveBeenCalledWith("id", CLIENT_ID);
    expect(eq).toHaveBeenCalledWith("trainer_id", "trainer-1");
    expect(getUserById).toHaveBeenCalledWith("u1");
    // Con el cliente del entrenador (RLS: 24 horas como máximo) y un minuto de margen
    expect(createAccessLink).toHaveBeenCalledWith(
      supabase,
      {
        type: "recovery",
        email: "lucia@ivanbcn.test",
        clientId: CLIENT_ID,
        userId: "u1",
      },
      new Date("2026-12-07T09:59:00Z"),
    );
    const url = `https://ivanbcn.netlify.app/access/${TOKEN}`;
    expect(state).toEqual({
      link: {
        url,
        message: `Hi Lucía, here is your link to set a new password on ivanbcn: ${url} (expires in 24 hours)`,
      },
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("un cliente sin cuenta no tiene recuperación", async () => {
    maybeSingle.mockResolvedValue({
      data: { ...withAccount, user_id: null, account: null },
      error: null,
    });
    await expect(createRecoveryAction(CLIENT_ID)).resolves.toEqual({
      error: "noAccount",
    });
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("un cliente que no es suyo o un id que no es uuid es notFound", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(createRecoveryAction(CLIENT_ID)).resolves.toEqual({
      error: "notFound",
    });
    await expect(createRecoveryAction("../otro")).resolves.toEqual({
      error: "notFound",
    });
    expect(createAccessLink).not.toHaveBeenCalled();
  });

  it("si no se puede leer su cuenta o crear el enlace, unexpected", async () => {
    getUserById.mockResolvedValue({
      data: { user: null },
      error: { status: 404 },
    });
    await expect(createRecoveryAction(CLIENT_ID)).resolves.toEqual({
      error: "unexpected",
    });
    expect(createAccessLink).not.toHaveBeenCalled();

    getUserById.mockResolvedValue({
      data: { user: { email: "lucia@ivanbcn.test" } },
      error: null,
    });
    createAccessLink.mockRejectedValue(new Error("RLS"));
    await expect(createRecoveryAction(CLIENT_ID)).resolves.toEqual({
      error: "unexpected",
    });
  });
});
