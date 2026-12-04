// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { saveClient, setClientStatus } from "./save";

vi.mock("server-only", () => ({}));

const data = {
  name: "Elena",
  email: "elena@correo.es",
  level: "beginner" as const,
  goal: null,
};

let result: { data: unknown; error: unknown };
const calls: unknown[][] = [];

function fakeDb() {
  const query = {
    insert: (...args: unknown[]) => (calls.push(["insert", ...args]), query),
    update: (...args: unknown[]) => (calls.push(["update", ...args]), query),
    eq: (...args: unknown[]) => (calls.push(["eq", ...args]), query),
    select: () => query,
    single: async () => result,
    maybeSingle: async () => result,
  };
  return { from: () => query } as unknown as SupabaseClient<Database>;
}

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  result = { data: { id: "c1" }, error: null };
});

describe("saveClient", () => {
  it("crea el cliente con el entrenador de la sesión", async () => {
    await expect(saveClient(fakeDb(), "t1", null, data)).resolves.toEqual({
      ok: true,
      id: "c1",
    });
    expect(calls).toContainEqual(["insert", { ...data, trainer_id: "t1" }]);
  });

  it("edita solo un cliente del entrenador", async () => {
    await saveClient(fakeDb(), "t1", "c1", data);
    expect(calls).toEqual([
      ["update", data],
      ["eq", "id", "c1"],
      ["eq", "trainer_id", "t1"],
    ]);
  });

  it("un email repetido es emailTaken", async () => {
    result = { data: null, error: { code: "23505" } };
    await expect(saveClient(fakeDb(), "t1", null, data)).resolves.toEqual({
      ok: false,
      error: "emailTaken",
    });
  });

  it("editar uno que no existe o no es suyo es notFound", async () => {
    result = { data: null, error: null };
    await expect(saveClient(fakeDb(), "t1", "c9", data)).resolves.toEqual({
      ok: false,
      error: "notFound",
    });
  });

  it("cualquier otro error es unexpected", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(saveClient(fakeDb(), "t1", null, data)).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
  });
});

describe("setClientStatus", () => {
  it("cambia solo el estado de un cliente del entrenador", async () => {
    await expect(
      setClientStatus(fakeDb(), "t1", "c1", "archived"),
    ).resolves.toEqual({ ok: true });
    expect(calls).toEqual([
      ["update", { status: "archived" }],
      ["eq", "id", "c1"],
      ["eq", "trainer_id", "t1"],
    ]);
  });

  it("uno que no existe o no es suyo es notFound", async () => {
    result = { data: null, error: null };
    await expect(
      setClientStatus(fakeDb(), "t1", "c9", "active"),
    ).resolves.toEqual({ ok: false, error: "notFound" });
  });

  it("un error de la base de datos es unexpected", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(
      setClientStatus(fakeDb(), "t1", "c1", "archived"),
    ).resolves.toEqual({ ok: false, error: "unexpected" });
  });
});
