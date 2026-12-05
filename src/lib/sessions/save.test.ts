// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { createSession, getNewSessionContext } from "./save";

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
