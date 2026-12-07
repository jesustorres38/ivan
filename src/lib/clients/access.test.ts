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
  recoveries: [],
};

beforeEach(() => {
  calls.length = 0;
});

const row = (
  status: "pending" | "used" | "revoked",
  expires_at: string,
  used_at: string | null = null,
) => ({ id: "i1", status, expires_at, used_at });

describe("getClientAccess", () => {
  it("trae el cliente del entrenador con su última invitación", async () => {
    result = {
      data: { ...client, invites: [row("pending", pending.expires_at)] },
      error: null,
    };

    await expect(getClientAccess(fakeDb(), "t1", "c1", now)).resolves.toEqual({
      name: "Nora Vidal",
      email: "nora@ivanbcn.test",
      status: "active",
      access: "pending",
      invite: {
        id: "i1",
        state: "pending",
        expiresAt: pending.expires_at,
        usedAt: null,
      },
      recoveryExpiresAt: null,
    });
    expect(calls).toContainEqual(["eq", "id", "c1"]);
    expect(calls).toContainEqual(["eq", "trainer_id", "t1"]);
    expect(calls).toContainEqual(["eq", "invites.type", "invite"]);
    // De cualquier estado: también usada, anulada o caducada
    expect(calls).not.toContainEqual(["eq", "invites.status", "pending"]);
    expect(calls).toContainEqual([
      "order",
      "created_at",
      { referencedTable: "invites", ascending: false },
    ]);
  });

  it.each([
    [
      "caducada",
      row("pending", expired.expires_at),
      null,
      "expired",
      "expired",
    ],
    ["anulada", row("revoked", pending.expires_at), null, "revoked", "none"],
    [
      "usada",
      row("used", pending.expires_at, "2026-12-05T18:00:00Z"),
      "u1",
      "used",
      "active",
    ],
  ])("una invitación %s", async (_, invite, userId, state, access) => {
    result = {
      data: { ...client, user_id: userId, invites: [invite] },
      error: null,
    };
    await expect(
      getClientAccess(fakeDb(), "t1", "c1", now),
    ).resolves.toMatchObject({
      access,
      invite: { state, usedAt: invite.used_at },
    });
  });

  it("con una recuperación pendiente, dice cuándo caduca", async () => {
    result = {
      data: {
        ...client,
        user_id: "u1",
        invites: [row("used", pending.expires_at, "2026-12-05T18:00:00Z")],
        recoveries: [{ status: "pending", expires_at: pending.expires_at }],
      },
      error: null,
    };
    await expect(
      getClientAccess(fakeDb(), "t1", "c1", now),
    ).resolves.toMatchObject({
      access: "active",
      recoveryExpiresAt: pending.expires_at,
    });
    // Solo las pendientes y sin caducar
    expect(calls).toContainEqual(["eq", "recoveries.type", "recovery"]);
    expect(calls).toContainEqual(["eq", "recoveries.status", "pending"]);
    expect(calls).toContainEqual([
      "gt",
      "recoveries.expires_at",
      now.toISOString(),
    ]);
  });

  it("sin invitaciones, sin acceso", async () => {
    result = { data: { ...client, invites: [] }, error: null };
    await expect(
      getClientAccess(fakeDb(), "t1", "c1", now),
    ).resolves.toMatchObject({ access: "none", invite: null });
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
