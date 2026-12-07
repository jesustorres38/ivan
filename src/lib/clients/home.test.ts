// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { getClientHome, RECENT_NOTES } from "./home";

vi.mock("server-only", () => ({}));

type Result = { data: unknown; error: unknown; count?: number | null };
let results: Record<string, Result>;
const calls: Record<string, unknown[][]> = {};

/** Cada tabla devuelve su resultado al final de la cadena (await o maybeSingle). */
function fakeDb() {
  return {
    from: (table: string) => {
      calls[table] = [];
      const query: object = new Proxy(
        {},
        {
          get: (_, method: string) => {
            if (method === "then") {
              return (resolve: (value: Result) => void) =>
                resolve(results[table]);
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

const session = {
  id: "s1",
  date: "2026-12-05",
  duration_min: 45,
  type: "technique",
  intensity: 7,
  objective: null,
  went_well: "Buen ritmo",
  to_improve: "La guardia",
};
const note = {
  id: "n1",
  body: "Estira antes",
  created_at: "2026-12-06T10:00:00Z",
  session_id: "s1",
  training_sessions: { date: "2026-12-05" },
};

beforeEach(() => {
  results = {
    clients: {
      data: {
        id: "c1",
        name: "Lucía Fernández",
        trainer: { display_name: "Marta Ruiz" },
      },
      error: null,
    },
    training_sessions: { data: [session], error: null, count: 6 },
    notes: { data: [note], error: null, count: 4 },
  };
});

describe("getClientHome", () => {
  it("trae su ficha por su cuenta, con su entrenador, su historial y sus notas", async () => {
    await expect(getClientHome(fakeDb(), "u1")).resolves.toEqual({
      clientId: "c1",
      name: "Lucía Fernández",
      trainerName: "Marta Ruiz",
      sessions: [
        {
          id: "s1",
          date: "2026-12-05",
          durationMin: 45,
          type: "technique",
          intensity: 7,
          summary: "Buen ritmo",
        },
      ],
      sessionCount: 6,
      notes: [
        {
          id: "n1",
          body: "Estira antes",
          createdAt: "2026-12-06T10:00:00Z",
          sessionId: "s1",
          sessionDate: "2026-12-05",
        },
      ],
      noteCount: 4,
    });

    expect(calls.clients).toContainEqual(["eq", "user_id", "u1"]);
    expect(calls.training_sessions).toContainEqual(["eq", "client_id", "c1"]);
    expect(calls.training_sessions).toContainEqual(["limit", 20]);
    expect(calls.notes).toContainEqual(["eq", "client_id", "c1"]);
    expect(calls.notes).toContainEqual(["limit", RECENT_NOTES]);
  });

  it("con allNotes trae todas las notas, y el historial que se pida", async () => {
    await getClientHome(fakeDb(), "u1", { allNotes: true, sessionLimit: 40 });
    expect(calls.notes.some(([method]) => method === "limit")).toBe(false);
    expect(calls.training_sessions).toContainEqual(["limit", 40]);
  });

  it("null si su cuenta no está vinculada a ninguna ficha", async () => {
    results.clients = { data: null, error: null };
    await expect(getClientHome(fakeDb(), "u1")).resolves.toBeNull();
  });

  it("lanza si falla alguna consulta", async () => {
    results.notes = { data: null, error: { code: "XX000" } };
    await expect(getClientHome(fakeDb(), "u1")).rejects.toThrow(
      "No se ha podido leer el historial",
    );
  });
});
