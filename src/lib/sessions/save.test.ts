// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import {
  createSession,
  deleteSession,
  getNewSessionContext,
  getSessionDetail,
  updateSession,
} from "./save";

vi.mock("server-only", () => ({}));

let result: { data: unknown; error: unknown };
const calls: unknown[][] = [];

function fakeDb() {
  const query = new Proxy(
    {},
    {
      get:
        (_, method: string) =>
        (...args: unknown[]) => {
          calls.push([method, ...args]);
          return method === "single" || method === "maybeSingle"
            ? Promise.resolve(result)
            : query;
        },
    },
  );
  return { from: () => query } as unknown as SupabaseClient<Database>;
}

const data = {
  date: "2026-12-05",
  duration_min: 60,
  type: "technique" as const,
  intensity: null,
  objective: "Guardia",
  to_improve: null,
  went_well: null,
};

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getNewSessionContext", () => {
  it("trae el cliente del entrenador con su última duración y su última sesión creada", async () => {
    result = {
      data: {
        name: "Lucía",
        status: "active",
        last: [{ duration_min: 45 }],
        newest: [{ id: "s9" }],
      },
      error: null,
    };

    await expect(getNewSessionContext(fakeDb(), "t1", "c1")).resolves.toEqual({
      name: "Lucía",
      status: "active",
      lastDurationMin: 45,
      newestSessionId: "s9",
    });
    expect(calls).toContainEqual(["eq", "id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
    expect(calls).toContainEqual([
      "order",
      "date",
      { referencedTable: "last", ascending: false },
    ]);
    expect(calls).toContainEqual([
      "order",
      "created_at",
      { referencedTable: "newest", ascending: false },
    ]);
  });

  it("sin sesiones, la última duración y la última sesión son null", async () => {
    result = {
      data: { name: "Tomás", status: "active", last: [], newest: [] },
      error: null,
    };
    await expect(
      getNewSessionContext(fakeDb(), "t1", "c1"),
    ).resolves.toMatchObject({ lastDurationMin: null, newestSessionId: null });
  });

  it("devuelve null si no existe o es de otro entrenador", async () => {
    result = { data: null, error: null };
    await expect(getNewSessionContext(fakeDb(), "t1", "c9")).resolves.toBe(
      null,
    );
  });
});

describe("createSession", () => {
  it("guarda la sesión con el cliente y el entrenador", async () => {
    result = { data: { id: "s1" }, error: null };

    await expect(createSession(fakeDb(), "t1", "c1", data)).resolves.toEqual({
      ok: true,
      id: "s1",
    });
    expect(calls).toContainEqual([
      "insert",
      { ...data, client_id: "c1", trainer_id: "t1" },
    ]);
  });

  it("un cliente que no es suyo es notFound", async () => {
    result = { data: null, error: { code: "23503" } };
    await expect(createSession(fakeDb(), "t1", "c9", data)).resolves.toEqual({
      ok: false,
      error: "notFound",
    });
  });

  it("cualquier otro error es unexpected", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(createSession(fakeDb(), "t1", "c1", data)).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
  });
});

describe("getSessionDetail", () => {
  it("trae la sesión del cliente y del entrenador, con el nombre del cliente y sus notas", async () => {
    result = {
      data: {
        id: "s1",
        date: "2026-12-04",
        duration_min: 45,
        type: "sparring",
        intensity: 8,
        objective: "Asaltos",
        to_improve: null,
        went_well: "Distancia",
        client: { name: "Lucía", status: "active" },
        notes: [{ id: "n1", body: "Muy bien" }],
      },
      error: null,
    };

    await expect(getSessionDetail(fakeDb(), "t1", "c1", "s1")).resolves.toEqual(
      {
        id: "s1",
        clientName: "Lucía",
        clientStatus: "active",
        date: "2026-12-04",
        durationMin: 45,
        type: "sparring",
        intensity: 8,
        objective: "Asaltos",
        toImprove: null,
        wentWell: "Distancia",
        notes: [{ id: "n1", body: "Muy bien" }],
      },
    );
    expect(calls).toContainEqual(["eq", "id", "s1"]);
    expect(calls).toContainEqual(["eq", "client_id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
  });

  it("devuelve null si no existe o no es suya", async () => {
    result = { data: null, error: null };
    await expect(getSessionDetail(fakeDb(), "t1", "c1", "s9")).resolves.toBe(
      null,
    );
  });

  it("lanza si falla la consulta", async () => {
    result = { data: null, error: { code: "XX000" } };
    await expect(getSessionDetail(fakeDb(), "t1", "c1", "s1")).rejects.toThrow(
      "No se ha podido leer la sesión",
    );
  });
});

describe("updateSession", () => {
  it("cambia la sesión del cliente y del entrenador", async () => {
    result = { data: { id: "s1" }, error: null };

    await expect(
      updateSession(fakeDb(), "t1", "c1", "s1", data),
    ).resolves.toEqual({ ok: true });
    expect(calls).toContainEqual(["update", data]);
    expect(calls).toContainEqual(["eq", "id", "s1"]);
    expect(calls).toContainEqual(["eq", "client_id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
  });

  it("si no hay fila que cambiar es notFound", async () => {
    result = { data: null, error: null };
    await expect(
      updateSession(fakeDb(), "t1", "c1", "s9", data),
    ).resolves.toEqual({ ok: false, error: "notFound" });
  });

  it("un error de la base de datos es unexpected", async () => {
    result = { data: null, error: { code: "23514" } };
    await expect(
      updateSession(fakeDb(), "t1", "c1", "s1", data),
    ).resolves.toEqual({ ok: false, error: "unexpected" });
  });
});

describe("deleteSession", () => {
  it("borra la sesión del cliente y del entrenador", async () => {
    result = { data: { id: "s1" }, error: null };

    await expect(deleteSession(fakeDb(), "t1", "c1", "s1")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toContainEqual(["delete"]);
    expect(calls).toContainEqual(["eq", "id", "s1"]);
    expect(calls).toContainEqual(["eq", "client_id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
  });

  it("si no hay fila que borrar es notFound", async () => {
    result = { data: null, error: null };
    await expect(deleteSession(fakeDb(), "t1", "c1", "s9")).resolves.toEqual({
      ok: false,
      error: "notFound",
    });
  });

  it("un error de la base de datos es unexpected", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(deleteSession(fakeDb(), "t1", "c1", "s1")).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
  });
});
