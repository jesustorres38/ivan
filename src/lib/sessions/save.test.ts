// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import {
  createSession,
  deleteSession,
  getNewSessionContext,
  getClientSessionDetail,
  getSessionDetail,
  updateSession,
} from "./save";

vi.mock("server-only", () => ({}));

type Result = { data: unknown; error: unknown };
let result: Result;
/** Respuestas de las consultas en orden; vacía, todas responden `result`. */
let results: Result[];
const calls: unknown[][] = [];

function fakeDb() {
  const query: object = new Proxy(
    {},
    {
      get: (_, method: string) => {
        // Una consulta sin single() también se espera con await
        if (method === "then") {
          const response = results.shift() ?? result;
          return (resolve: (value: Result) => void) => resolve(response);
        }
        return (...args: unknown[]) => {
          calls.push([method, ...args]);
          return method === "single" || method === "maybeSingle"
            ? Promise.resolve(results.shift() ?? result)
            : query;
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

/** La fila de la sesión. */
const row = {
  date: "2026-12-05",
  duration_min: 60,
  type: "technique" as const,
  intensity: null,
  objective: "Guardia",
  to_improve: null,
  went_well: null,
};
const data = { ...row, note: null };
const withNote = { ...data, note: "Estira al acabar" };

beforeEach(() => {
  calls.length = 0;
  results = [];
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
      { ...row, client_id: "c1", trainer_id: "t1" },
    ]);
    expect(calls).not.toContainEqual(["from", "notes"]);
  });

  it("guarda la nota con la sesión", async () => {
    result = { data: { id: "s1" }, error: null };

    await expect(
      createSession(fakeDb(), "t1", "c1", withNote),
    ).resolves.toEqual({ ok: true, id: "s1" });
    expect(calls).toContainEqual([
      "insert",
      {
        client_id: "c1",
        trainer_id: "t1",
        session_id: "s1",
        body: "Estira al acabar",
      },
    ]);
  });

  it("si la nota falla, deshace la sesión y es unexpected", async () => {
    results = [
      { data: { id: "s1" }, error: null },
      { data: null, error: { code: "23514" } },
      { data: { id: "s1" }, error: null },
    ];

    await expect(
      createSession(fakeDb(), "t1", "c1", withNote),
    ).resolves.toEqual({ ok: false, error: "unexpected" });
    expect(calls).toContainEqual(["delete"]);
    expect(calls).toContainEqual(["eq", "id", "s1"]);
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

describe("getClientSessionDetail", () => {
  it("trae la sesión solo si es de la ficha de su cuenta", async () => {
    result = {
      data: {
        id: "s1",
        date: "2026-12-04",
        duration_min: 45,
        type: "sparring",
        intensity: null,
        objective: null,
        to_improve: "Guardia",
        went_well: null,
        client: { name: "Lucía", status: "active" },
        notes: [],
      },
      error: null,
    };

    await expect(
      getClientSessionDetail(fakeDb(), "u1", "s1"),
    ).resolves.toMatchObject({
      id: "s1",
      clientName: "Lucía",
      intensity: null,
      toImprove: "Guardia",
      notes: [],
    });
    expect(calls).toContainEqual(["eq", "id", "s1"]);
    expect(calls).toContainEqual(["eq", "client.user_id", "u1"]);
    expect(calls).toContainEqual([
      "select",
      expect.stringContaining("clients!inner"),
    ]);
  });

  it("devuelve null si no existe o no es suya", async () => {
    result = { data: null, error: null };
    await expect(
      getClientSessionDetail(fakeDb(), "u1", "s9"),
    ).resolves.toBeNull();
  });

  it("lanza si falla la consulta", async () => {
    result = { data: null, error: { code: "XX000" } };
    await expect(getClientSessionDetail(fakeDb(), "u1", "s1")).rejects.toThrow(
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
    expect(calls).toContainEqual(["update", row]);
    expect(calls).toContainEqual(["eq", "id", "s1"]);
    expect(calls).toContainEqual(["eq", "client_id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
  });

  it("sin nota, borra las notas de la sesión", async () => {
    result = { data: { id: "s1" }, error: null };

    await updateSession(fakeDb(), "t1", "c1", "s1", data);
    const notes = calls.slice(calls.findIndex((c) => c[1] === "notes"));
    expect(notes).toContainEqual(["delete"]);
    expect(notes).toContainEqual(["eq", "session_id", "s1"]);
    expect(notes).toContainEqual(["eq", "trainer_id", "t1"]);
  });

  it("con nota, cambia la primera nota de la sesión", async () => {
    results = [
      { data: { id: "s1" }, error: null },
      { data: { id: "n1" }, error: null },
      { data: null, error: null },
    ];

    await expect(
      updateSession(fakeDb(), "t1", "c1", "s1", withNote),
    ).resolves.toEqual({ ok: true });
    expect(calls).toContainEqual(["update", { body: "Estira al acabar" }]);
    expect(calls).toContainEqual(["eq", "id", "n1"]);
  });

  it("con nota y sin ninguna guardada, la crea", async () => {
    results = [
      { data: { id: "s1" }, error: null },
      { data: null, error: null },
      { data: null, error: null },
    ];

    await expect(
      updateSession(fakeDb(), "t1", "c1", "s1", withNote),
    ).resolves.toEqual({ ok: true });
    expect(calls).toContainEqual([
      "insert",
      {
        client_id: "c1",
        trainer_id: "t1",
        session_id: "s1",
        body: "Estira al acabar",
      },
    ]);
  });

  it("si la nota falla, es unexpected", async () => {
    results = [
      { data: { id: "s1" }, error: null },
      { data: null, error: { code: "42501" } },
    ];

    await expect(
      updateSession(fakeDb(), "t1", "c1", "s1", withNote),
    ).resolves.toEqual({ ok: false, error: "unexpected" });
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
