// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { clientAccess, getClientAccess } from "./access";

vi.mock("server-only", () => ({}));

const now = new Date("2026-12-07T10:00:00Z");
const pending = {
  status: "pending" as const,
  expires_at: "2026-12-10T10:00:00Z",
};
const expired = {
  status: "pending" as const,
  expires_at: "2026-12-01T10:00:00Z",
};

describe("clientAccess", () => {
  it("con cuenta, tiene acceso aunque quede una invitación", () => {
    expect(clientAccess("u1", pending, now)).toBe("active");
  });

  it("sin cuenta, según su última invitación pendiente", () => {
    expect(clientAccess(null, pending, now)).toBe("pending");
    expect(clientAccess(null, expired, now)).toBe("expired");
    expect(clientAccess(null, undefined, now)).toBe("none");
  });
});

let result: { data: unknown; error: unknown };
const calls: unknown[][] = [];

function fakeDb() {
  const query: object = new Proxy(
    {},
    {
      get:
        (_, method: string) =>
        (...args: unknown[]) => {
          calls.push([method, ...args]);
          return method === "maybeSingle" ? Promise.resolve(result) : query;
        },
    },
  );
  return { from: () => query } as unknown as SupabaseClient<Database>;
}

const client = {
  name: "Nora Vidal",
  email: "nora@ivanbcn.test",
  status: "active",
  user_id: null,
};

beforeEach(() => {
  calls.length = 0;
});

describe("getClientAccess", () => {
  it("trae el cliente del entrenador con su última invitación pendiente", async () => {
    result = { data: { ...client, invites: [pending] }, error: null };

    await expect(getClientAccess(fakeDb(), "t1", "c1", now)).resolves.toEqual({
      name: "Nora Vidal",
      email: "nora@ivanbcn.test",
      status: "active",
      access: "pending",
      inviteExpiresAt: "2026-12-10T10:00:00Z",
    });
    expect(calls).toContainEqual(["eq", "id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
    expect(calls).toContainEqual(["eq", "invites.type", "invite"]);
    expect(calls).toContainEqual(["eq", "invites.status", "pending"]);
  });

  it("con cuenta, no muestra la fecha de ninguna invitación", async () => {
    result = {
      data: { ...client, user_id: "u1", invites: [pending] },
      error: null,
    };
    await expect(
      getClientAccess(fakeDb(), "t1", "c1", now),
    ).resolves.toMatchObject({ access: "active", inviteExpiresAt: null });
  });

  it("sin invitaciones, sin acceso", async () => {
    result = { data: { ...client, invites: [] }, error: null };
    await expect(
      getClientAccess(fakeDb(), "t1", "c1", now),
    ).resolves.toMatchObject({ access: "none", inviteExpiresAt: null });
  });

  it("devuelve null si no existe o es de otro entrenador", async () => {
    result = { data: null, error: null };
    await expect(
      getClientAccess(fakeDb(), "t1", "c9", now),
    ).resolves.toBeNull();
  });

  it("lanza si falla la consulta", async () => {
    result = { data: null, error: { code: "XX000" } };
    await expect(getClientAccess(fakeDb(), "t1", "c1", now)).rejects.toThrow(
      "No se ha podido leer el cliente",
    );
  });
});
