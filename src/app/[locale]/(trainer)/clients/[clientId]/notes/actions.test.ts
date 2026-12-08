// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createNoteAction,
  deleteNoteAction,
  updateNoteAction,
} from "./actions";

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRole(...args),
}));

const createNote = vi.fn();
const updateNote = vi.fn();
const deleteNote = vi.fn();
vi.mock("@/lib/notes/save", () => ({
  createNote: (...args: unknown[]) => createNote(...args),
  updateNote: (...args: unknown[]) => updateNote(...args),
  deleteNote: (...args: unknown[]) => deleteNote(...args),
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
const NOTE_ID = "d0000000-0000-4000-8000-000000000001";
const notesTab = `REDIRECT:/es/clients/${CLIENT_ID}?tab=notes`;

function form(body: string) {
  const data = new FormData();
  data.set("body", body);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireRole.mockResolvedValue({ id: "trainer-1", role: "trainer" });
  createNote.mockResolvedValue({ ok: true });
  updateNote.mockResolvedValue({ ok: true });
  deleteNote.mockResolvedValue({ ok: true });
});

describe("createNoteAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(
      createNoteAction(CLIENT_ID, {}, form("Estira")),
    ).rejects.toThrow("REDIRECT:/home");
    expect(requireRole).toHaveBeenCalledWith("trainer");
    expect(createNote).not.toHaveBeenCalled();
  });

  it("guarda y vuelve a la pestaña Notas", async () => {
    await expect(
      createNoteAction(CLIENT_ID, {}, form("  Estira al acabar ")),
    ).rejects.toThrow(notesTab);
    expect(createNote).toHaveBeenCalledWith({}, "trainer-1", CLIENT_ID, {
      body: "Estira al acabar",
    });
  });

  it("vuelve a validar en el servidor", async () => {
    await expect(createNoteAction(CLIENT_ID, {}, form("  "))).resolves.toEqual({
      fieldErrors: { body: "bodyRequired" },
    });
    await expect(
      createNoteAction(CLIENT_ID, {}, new FormData()),
    ).resolves.toEqual({ fieldErrors: { body: "bodyRequired" } });
    expect(createNote).not.toHaveBeenCalled();
  });

  it("rechaza un id de cliente que no es un uuid", async () => {
    await expect(
      createNoteAction("../otro", {}, form("Estira")),
    ).resolves.toEqual({ error: "notFound" });
    expect(createNote).not.toHaveBeenCalled();
  });

  it("muestra el error si no se ha podido guardar", async () => {
    createNote.mockResolvedValue({ ok: false, error: "unexpected" });
    await expect(
      createNoteAction(CLIENT_ID, {}, form("Estira")),
    ).resolves.toEqual({ error: "unexpected" });
  });
});

describe("updateNoteAction", () => {
  it("guarda los cambios y vuelve a la pestaña Notas", async () => {
    await expect(
      updateNoteAction(CLIENT_ID, NOTE_ID, {}, form("Nuevo texto")),
    ).rejects.toThrow(notesTab);
    expect(updateNote).toHaveBeenCalledWith(
      {},
      "trainer-1",
      CLIENT_ID,
      NOTE_ID,
      { body: "Nuevo texto" },
    );
  });

  it("vuelve a validar en el servidor", async () => {
    await expect(
      updateNoteAction(CLIENT_ID, NOTE_ID, {}, form("a".repeat(5001))),
    ).resolves.toEqual({ fieldErrors: { body: "bodyTooLong" } });
    expect(updateNote).not.toHaveBeenCalled();
  });

  it("rechaza ids que no son uuid", async () => {
    await expect(
      updateNoteAction(CLIENT_ID, "x", {}, form("Estira")),
    ).resolves.toEqual({ error: "notFound" });
    expect(updateNote).not.toHaveBeenCalled();
  });

  it("si la nota ya no existe, notFound", async () => {
    updateNote.mockResolvedValue({ ok: false, error: "notFound" });
    await expect(
      updateNoteAction(CLIENT_ID, NOTE_ID, {}, form("Estira")),
    ).resolves.toEqual({ error: "notFound" });
  });
});

describe("deleteNoteAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));
    await expect(deleteNoteAction(CLIENT_ID, NOTE_ID)).rejects.toThrow(
      "REDIRECT:/home",
    );
    expect(deleteNote).not.toHaveBeenCalled();
  });

  it("borra y vuelve a la pestaña Notas con el aviso", async () => {
    await expect(deleteNoteAction(CLIENT_ID, NOTE_ID)).rejects.toThrow(
      `${notesTab}&noteDeleted=1`,
    );
    expect(deleteNote).toHaveBeenCalledWith(
      {},
      "trainer-1",
      CLIENT_ID,
      NOTE_ID,
    );
  });

  it("rechaza ids que no son uuid", async () => {
    await expect(deleteNoteAction(CLIENT_ID, "x")).resolves.toEqual({
      error: "notFound",
    });
    expect(deleteNote).not.toHaveBeenCalled();
  });

  it("devuelve el error si no se ha podido borrar", async () => {
    deleteNote.mockResolvedValue({ ok: false, error: "unexpected" });
    await expect(deleteNoteAction(CLIENT_ID, NOTE_ID)).resolves.toEqual({
      error: "unexpected",
    });
  });
});
