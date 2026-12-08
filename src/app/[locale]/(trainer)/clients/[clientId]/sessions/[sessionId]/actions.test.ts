// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteSessionAction, updateSessionAction } from "./actions";

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRole(...args),
}));

const updateSession = vi.fn();
const deleteSession = vi.fn();
vi.mock("@/lib/sessions/save", () => ({
  updateSession: (...args: unknown[]) => updateSession(...args),
  deleteSession: (...args: unknown[]) => deleteSession(...args),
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
const SESSION_ID = "c0000000-0000-4000-8000-000000000001";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    date: "2026-12-01",
    duration: "other",
    durationCustom: "75",
    type: "sparring",
    intensity: "",
    objective: "Asaltos",
    toImprove: "",
    wentWell: "Distancia",
    ...values,
  }))
    data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-05T10:00:00Z") });
  requireRole.mockResolvedValue({ id: "trainer-1", role: "trainer" });
  updateSession.mockResolvedValue({ ok: true });
  deleteSession.mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("updateSessionAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(
      updateSessionAction(CLIENT_ID, SESSION_ID, {}, form({})),
    ).rejects.toThrow("REDIRECT:/home");
    expect(requireRole).toHaveBeenCalledWith("trainer");
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("guarda los cambios y vuelve al detalle de la sesión", async () => {
    await expect(
      updateSessionAction(CLIENT_ID, SESSION_ID, {}, form({})),
    ).rejects.toThrow(
      `REDIRECT:/es/clients/${CLIENT_ID}/sessions/${SESSION_ID}`,
    );

    expect(updateSession).toHaveBeenCalledWith(
      {},
      "trainer-1",
      CLIENT_ID,
      SESSION_ID,
      {
        date: "2026-12-01",
        duration_min: 75,
        type: "sparring",
        intensity: null,
        objective: "Asaltos",
        to_improve: null,
        went_well: "Distancia",
        note: null,
      },
    );
  });

  it("guarda la nota si el interruptor está encendido", async () => {
    await expect(
      updateSessionAction(
        CLIENT_ID,
        SESSION_ID,
        {},
        form({ addNote: "on", note: "Estira al acabar" }),
      ),
    ).rejects.toThrow("REDIRECT:");
    expect(updateSession.mock.calls[0][4]).toMatchObject({
      note: "Estira al acabar",
    });
  });

  it("vuelve a validar en el servidor", async () => {
    await expect(
      updateSessionAction(
        CLIENT_ID,
        SESSION_ID,
        {},
        form({ date: "2026-12-06", durationCustom: "0" }),
      ),
    ).resolves.toEqual({
      fieldErrors: { date: "dateInFuture", durationCustom: "durationInvalid" },
    });
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("rechaza ids que no son uuid", async () => {
    await expect(
      updateSessionAction(CLIENT_ID, "../otra", {}, form({})),
    ).resolves.toEqual({ error: "notFound" });
    await expect(
      updateSessionAction("x", SESSION_ID, {}, form({})),
    ).resolves.toEqual({ error: "notFound" });
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("muestra el error si no se ha podido guardar", async () => {
    updateSession.mockResolvedValue({ ok: false, error: "notFound" });
    await expect(
      updateSessionAction(CLIENT_ID, SESSION_ID, {}, form({})),
    ).resolves.toEqual({ error: "notFound" });
  });
});

describe("deleteSessionAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(deleteSessionAction(CLIENT_ID, SESSION_ID)).rejects.toThrow(
      "REDIRECT:/home",
    );
    expect(deleteSession).not.toHaveBeenCalled();
  });

  it("borra y vuelve al detalle del cliente con el aviso", async () => {
    await expect(deleteSessionAction(CLIENT_ID, SESSION_ID)).rejects.toThrow(
      `REDIRECT:/es/clients/${CLIENT_ID}?sessionDeleted=1`,
    );
    expect(deleteSession).toHaveBeenCalledWith(
      {},
      "trainer-1",
      CLIENT_ID,
      SESSION_ID,
    );
  });

  it("rechaza ids que no son uuid", async () => {
    await expect(deleteSessionAction(CLIENT_ID, "x")).resolves.toEqual({
      error: "notFound",
    });
    expect(deleteSession).not.toHaveBeenCalled();
  });

  it("muestra el error si no se ha podido borrar", async () => {
    deleteSession.mockResolvedValue({ ok: false, error: "unexpected" });
    await expect(deleteSessionAction(CLIENT_ID, SESSION_ID)).resolves.toEqual({
      error: "unexpected",
    });
  });
});
