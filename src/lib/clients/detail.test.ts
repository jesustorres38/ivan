// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import {
  getClientDetail,
  SESSIONS_MAX,
  SESSIONS_PAGE_SIZE,
  sessionLimit,
} from "./detail";

vi.mock("server-only", () => ({}));

type Result = { data: unknown; error: unknown; count?: number | null };

const now = new Date("2026-12-04T10:00:00Z");
let results: Record<string, Result>;
let calls: Record<string, unknown[][]>;

/** Cada tabla devuelve su resultado al final de la cadena, sea cual sea el último método. */
function fakeDb() {
  return {
    from: (table: string) => {
      calls[table] = [];
      const query = new Proxy(
        {},
        {
          get: (_, method: string) => {
            if (method === "then") {
              const result = results[table];
              return (resolve: (value: Result) => void) => resolve(result);
            }
            return (...args: unknown[]) => {
              calls[table].push([method, ...args]);
              return method === "maybeSingle"
                ? Promise.resolve(results[table])
                : query;
            };
          },
        },
      );
      return query;
    },
  } as unknown as SupabaseClient<Database>;
}

const client = {
  id: "c1",
  name: "Lucía",
  level: "intermediate",
  goal: "Primer combate",
  start_date: "2026-06-07",
  status: "active",
  user_id: null,
};

beforeEach(() => {
  calls = {};
  results = {
    clients: { data: client, error: null },
    training_sessions: { data: [], error: null, count: 0 },
    notes: { data: [], error: null },
    invitations: { data: [], error: null },
  };
});

describe("getClientDetail", () => {
  it("lee solo datos del cliente y del entrenador", async () => {
    await getClientDetail(fakeDb(), "t1", "c1", { now });

    expect(calls.clients).toContainEqual(["eq", "id", "c1"]);
    expect(calls.clients).toContainEqual(["eq", "trainer_id", "t1"]);
    for (const table of ["training_sessions", "notes"]) {
      expect(calls[table]).toContainEqual(["eq", "client_id", "c1"]);
      expect(calls[table]).toContainEqual(["eq", "trainer_id", "t1"]);
    }
    expect(calls.invitations).toContainEqual(["eq", "client_id", "c1"]);
  });

  it("trae las sesiones más recientes primero, con el total", async () => {
    results.training_sessions = {
      data: [
        {
          id: "s1",
          date: "2026-12-03",
          duration_min: 60,
          type: "sparring",
          intensity: 8,
          objective: null,
          went_well: "Buena distancia",
          to_improve: "La guardia",
        },
      ],
      error: null,
      count: 25,
    };

    const detail = await getClientDetail(fakeDb(), "t1", "c1", { now });

    expect(calls.training_sessions).toContainEqual([
      "order",
      "date",
      { ascending: false },
    ]);
    expect(calls.training_sessions).toContainEqual([
      "limit",
      SESSIONS_PAGE_SIZE,
    ]);
    expect(detail?.sessionCount).toBe(25);
    // Sin "Ver más", la primera página
    expect(detail?.sessions).toEqual([
      {
        id: "s1",
        date: "2026-12-03",
        durationMin: 60,
        type: "sparring",
        intensity: 8,
        summary: "Buena distancia",
      },
    ]);
  });

  it("las notas llevan su sesión y su fecha, o null si son generales", async () => {
    results.notes = {
      data: [
        {
          id: "n1",
          body: "De sesión",
          created_at: "2026-12-03T18:00:00Z",
          session_id: "s1",
          training_sessions: { date: "2026-12-03" },
        },
        {
          id: "n2",
          body: "General",
          created_at: "2026-12-01T18:00:00Z",
          session_id: null,
          training_sessions: null,
        },
      ],
      error: null,
    };

    const detail = await getClientDetail(fakeDb(), "t1", "c1", { now });

    expect(
      detail?.notes.map(({ sessionId, sessionDate }) => [
        sessionId,
        sessionDate,
      ]),
    ).toEqual([
      ["s1", "2026-12-03"],
      [null, null],
    ]);
  });

  it.each([
    ["active", { user_id: "u1" }, []],
    [
      "pending",
      {},
      [{ status: "pending", expires_at: "2026-12-10T00:00:00Z" }],
    ],
    [
      "expired",
      {},
      [{ status: "pending", expires_at: "2026-12-01T00:00:00Z" }],
    ],
    ["none", {}, []],
  ])("calcula el acceso: %s", async (access, clientFields, invites) => {
    results.clients = { data: { ...client, ...clientFields }, error: null };
    results.invitations = { data: invites, error: null };

    const detail = await getClientDetail(fakeDb(), "t1", "c1", { now });
    expect(detail?.access).toBe(access);
  });

  it("devuelve null si no existe o es de otro entrenador", async () => {
    results.clients = { data: null, error: null };
    await expect(getClientDetail(fakeDb(), "t1", "c9", { now })).resolves.toBe(
      null,
    );
  });

  it("falla si no puede leer", async () => {
    results.notes = { data: null, error: { code: "42501" } };
    await expect(
      getClientDetail(fakeDb(), "t1", "c1", { now }),
    ).rejects.toThrow("No se ha podido leer el cliente");
  });
});

describe("getClientDetail con Ver más", () => {
  it("trae tantas sesiones como se pidan", async () => {
    await getClientDetail(fakeDb(), "t1", "c1", { now, sessionLimit: 40 });
    expect(calls.training_sessions).toContainEqual(["limit", 40]);
  });
});

describe("sessionLimit", () => {
  it.each([
    [undefined, 20],
    ["", 20],
    ["abc", 20],
    ["-40", 20],
    ["0", 20],
    ["20", 20],
    ["40", 40],
    ["41", 60],
    ["2.5", 20],
    [["60", "80"], 60],
    ["999999", SESSIONS_MAX],
  ])("?sessions=%j muestra %i", (param, expected) => {
    expect(sessionLimit(param)).toBe(expected);
  });
});
