// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionAction } from "./actions";

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRole(...args),
}));

const createSession = vi.fn();
vi.mock("@/lib/sessions/save", () => ({
  createSession: (...args: unknown[]) => createSession(...args),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

// Las rutas llevan el idioma de la petición (src/i18n/redirect.ts).
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));

const CLIENT_ID = "b0000000-0000-4000-8000-000000000001";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    date: "2026-12-01",
    duration: "60",
    durationCustom: "",
    type: "technique",
    intensity: "7",
    objective: "Guardia",
    toImprove: "",
    wentWell: "",
    ...values,
  }))
    data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-05T10:00:00Z") });
  requireRole.mockResolvedValue({ id: "trainer-1", role: "trainer" });
  createSession.mockResolvedValue({ ok: true, id: "s1" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createSessionAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(
      createSessionAction(CLIENT_ID, "list", {}, form({})),
    ).rejects.toThrow("REDIRECT:/home");
    expect(requireRole).toHaveBeenCalledWith("trainer");
    expect(createSession).not.toHaveBeenCalled();
  });

  it("guarda y vuelve a la lista con el aviso", async () => {
    await expect(
      createSessionAction(CLIENT_ID, "list", {}, form({})),
    ).rejects.toThrow(`REDIRECT:/es/clients?sessionSaved=${CLIENT_ID}`);

    expect(createSession).toHaveBeenCalledWith({}, "trainer-1", CLIENT_ID, {
      date: "2026-12-01",
      duration_min: 60,
      type: "technique",
      intensity: 7,
      objective: "Guardia",
      to_improve: null,
      went_well: null,
      note: null,
    });
  });

  it("guarda la nota si el interruptor está encendido", async () => {
    await expect(
      createSessionAction(
        CLIENT_ID,
        "list",
        {},
        form({ addNote: "on", note: " Estira al acabar " }),
      ),
    ).rejects.toThrow("REDIRECT:");
    expect(createSession.mock.calls[0][3]).toMatchObject({
      note: "Estira al acabar",
    });
  });

  it("si se abrió desde el detalle, vuelve al detalle", async () => {
    await expect(
      createSessionAction(CLIENT_ID, "detail", {}, form({})),
    ).rejects.toThrow(new RegExp(`REDIRECT:/es/clients/${CLIENT_ID}$`));
  });

  it("vuelve a validar en el servidor, con hoy en la zona del gimnasio", async () => {
    await expect(
      createSessionAction(
        CLIENT_ID,
        "list",
        {},
        form({ date: "2026-12-06", type: "" }),
      ),
    ).resolves.toEqual({
      fieldErrors: { date: "dateInFuture", type: "typeRequired" },
    });
    expect(createSession).not.toHaveBeenCalled();
  });

  it("rechaza un id de cliente que no es un uuid", async () => {
    await expect(
      createSessionAction("../otro", "list", {}, form({})),
    ).resolves.toEqual({ error: "notFound" });
    expect(createSession).not.toHaveBeenCalled();
  });

  it("muestra el error si no se ha podido guardar", async () => {
    createSession.mockResolvedValue({ ok: false, error: "unexpected" });
    await expect(
      createSessionAction(CLIENT_ID, "list", {}, form({})),
    ).resolves.toEqual({ error: "unexpected" });
  });
});
