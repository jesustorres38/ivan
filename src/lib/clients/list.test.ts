// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { listClients } from "./list";

vi.mock("server-only", () => ({}));

function fakeDb(result: { data: unknown; error: unknown }) {
  const calls: unknown[][] = [];
  const query = {
    select: (...args: unknown[]) => (calls.push(["select", ...args]), query),
    eq: (...args: unknown[]) => (calls.push(["eq", ...args]), query),
    order: (...args: unknown[]) => (calls.push(["order", ...args]), query),
    limit: async (...args: unknown[]) => (
      calls.push(["limit", ...args]),
      result
    ),
  };
  const db = { from: () => query } as unknown as SupabaseClient<Database>;
  return { db, calls };
}

describe("listClients", () => {
  it("devuelve los clientes del entrenador con la fecha de su última sesión", async () => {
    const { db, calls } = fakeDb({
      data: [
        {
          id: "c1",
          name: "Lucía",
          level: "intermediate",
          status: "active",
          training_sessions: [{ date: "2026-12-01" }],
        },
        {
          id: "c2",
          name: "Tomás",
          level: "beginner",
          status: "archived",
          training_sessions: [],
        },
      ],
      error: null,
    });

    await expect(listClients(db, "trainer-1")).resolves.toEqual([
      {
        id: "c1",
        name: "Lucía",
        level: "intermediate",
        status: "active",
        lastSessionDate: "2026-12-01",
      },
      {
        id: "c2",
        name: "Tomás",
        level: "beginner",
        status: "archived",
        lastSessionDate: null,
      },
    ]);
    expect(calls).toContainEqual(["eq", "trainer_id", "trainer-1"]);
    // Solo la sesión más reciente de cada cliente
    expect(calls).toContainEqual([
      "order",
      "date",
      { referencedTable: "training_sessions", ascending: false },
    ]);
    expect(calls).toContainEqual([
      "limit",
      1,
      { referencedTable: "training_sessions" },
    ]);
  });

  it("falla si no puede leer los clientes", async () => {
    const { db } = fakeDb({ data: null, error: { code: "42501" } });
    await expect(listClients(db, "trainer-1")).rejects.toThrow(
      "No se han podido leer los clientes",
    );
  });
});
