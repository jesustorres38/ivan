// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import {
  createNote,
  deleteNote,
  getGeneralNote,
  getNoteClient,
  updateNote,
} from "./save";

vi.mock("server-only", () => ({}));

type Result = { data: unknown; error: unknown };
let result: Result;
const calls: unknown[][] = [];

function fakeDb() {
  const query: object = new Proxy(
    {},
    {
      get: (_, method: string) => {
        // Una consulta sin single() también se espera con await
        if (method === "then")
          return (resolve: (value: Result) => void) => resolve(result);
        return (...args: unknown[]) => {
          calls.push([method, ...args]);
          return method === "maybeSingle" ? Promise.resolve(result) : query;
        };
      },
    },
  );
  return {
    from: (table: string) => {
      calls.push(["from", table]);
      return query;
    },
  } as unknown as SupabaseClient<Database>;
}

/** Los filtros que hacen que solo se toque una nota general del cliente y del entrenador. */
function expectGeneralNoteFilters(noteId: string) {
  expect(calls).toContainEqual(["eq", "id", noteId]);
  expect(calls).toContainEqual(["eq", "client_id", "c1"]);
  expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
  expect(calls).toContainEqual(["is", "session_id", null]);
}

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getNoteClient", () => {
  it("trae el nombre y el estado de un cliente del entrenador", async () => {
    result = { data: { name: "Lucía", status: "active" }, error: null };

    await expect(getNoteClient(fakeDb(), "t1", "c1")).resolves.toEqual({
      name: "Lucía",
      status: "active",
    });
    expect(calls).toContainEqual(["eq", "id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
  });

  it("devuelve null si no existe o es de otro entrenador", async () => {
    result = { data: null, error: null };
    await expect(getNoteClient(fakeDb(), "t1", "c9")).resolves.toBeNull();
  });
});

describe("getGeneralNote", () => {
  it("trae una nota general del cliente, con su nombre", async () => {
    result = {
      data: {
        id: "n1",
        body: "Estira",
        updated_at: "2026-12-06T10:00:00Z",
        client: { name: "Lucía" },
      },
      error: null,
    };

    await expect(getGeneralNote(fakeDb(), "t1", "c1", "n1")).resolves.toEqual({
      id: "n1",
      body: "Estira",
      updatedAt: "2026-12-06T10:00:00Z",
      clientName: "Lucía",
    });
    expectGeneralNoteFilters("n1");
  });

  it("devuelve null si no existe, no es suya o es de una sesión", async () => {
    result = { data: null, error: null };
    await expect(
      getGeneralNote(fakeDb(), "t1", "c1", "n9"),
    ).resolves.toBeNull();
  });

  it("lanza si falla la consulta", async () => {
    result = { data: null, error: { code: "XX000" } };
    await expect(getGeneralNote(fakeDb(), "t1", "c1", "n1")).rejects.toThrow(
      "No se ha podido leer la nota",
    );
  });
});

describe("createNote", () => {
  it("guarda una nota general del cliente y del entrenador", async () => {
    result = { data: null, error: null };

    await expect(
      createNote(fakeDb(), "t1", "c1", { body: "Estira" }),
    ).resolves.toEqual({ ok: true });
    expect(calls).toContainEqual([
      "insert",
      { client_id: "c1", trainer_id: "t1", body: "Estira" },
    ]);
  });

  it("un cliente que no es suyo es notFound", async () => {
    result = { data: null, error: { code: "23503" } };
    await expect(
      createNote(fakeDb(), "t1", "c9", { body: "Estira" }),
    ).resolves.toEqual({ ok: false, error: "notFound" });
  });

  it("cualquier otro error es unexpected", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(
      createNote(fakeDb(), "t1", "c1", { body: "Estira" }),
    ).resolves.toEqual({ ok: false, error: "unexpected" });
  });
});

describe("updateNote", () => {
  it("cambia el texto de una nota general", async () => {
    result = { data: { id: "n1" }, error: null };

    await expect(
      updateNote(fakeDb(), "t1", "c1", "n1", { body: "Nuevo" }),
    ).resolves.toEqual({ ok: true });
    expect(calls).toContainEqual(["update", { body: "Nuevo" }]);
    expectGeneralNoteFilters("n1");
  });

  it("si no hay fila que cambiar es notFound", async () => {
    result = { data: null, error: null };
    await expect(
      updateNote(fakeDb(), "t1", "c1", "n9", { body: "Nuevo" }),
    ).resolves.toEqual({ ok: false, error: "notFound" });
  });

  it("un error de la base de datos es unexpected", async () => {
    result = { data: null, error: { code: "23514" } };
    await expect(
      updateNote(fakeDb(), "t1", "c1", "n1", { body: "Nuevo" }),
    ).resolves.toEqual({ ok: false, error: "unexpected" });
  });
});

describe("deleteNote", () => {
  it("borra una nota general", async () => {
    result = { data: { id: "n1" }, error: null };

    await expect(deleteNote(fakeDb(), "t1", "c1", "n1")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toContainEqual(["delete"]);
    expectGeneralNoteFilters("n1");
  });

  it("si no hay fila que borrar es notFound", async () => {
    result = { data: null, error: null };
    await expect(deleteNote(fakeDb(), "t1", "c1", "n9")).resolves.toEqual({
      ok: false,
      error: "notFound",
    });
  });

  it("un error de la base de datos es unexpected", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(deleteNote(fakeDb(), "t1", "c1", "n1")).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
  });
});
