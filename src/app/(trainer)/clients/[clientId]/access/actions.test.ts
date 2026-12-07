// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createInviteAction } from "./actions";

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
const supabase = {
  from: () => ({
    select: () => {
      const chain = {
        eq: (...args: unknown[]) => {
          eq(...args);
          return chain;
        },
        maybeSingle,
      };
      return chain;
    },
  }),
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => supabase,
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
