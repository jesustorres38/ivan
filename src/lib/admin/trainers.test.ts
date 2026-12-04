// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { createTrainer, listTrainers } from "./trainers";

vi.mock("server-only", () => ({}));

const now = new Date("2026-12-04T10:00:00Z");

const createUser = vi.fn();
const deleteUser = vi.fn();
const getUserById = vi.fn();
const profilesInsert = vi.fn();
let profiles: { id: string; display_name: string; locale: string }[] = [];
let invites: { user_id: string; status: string; expires_at: string }[] = [];

// Cliente de administración mínimo: solo las consultas que hace el módulo.
const admin = {
  auth: { admin: { createUser, deleteUser, getUserById } },
  from: (table: string) =>
    table === "profiles"
      ? {
          insert: profilesInsert,
          select: () => ({
            eq: () => ({
              order: async () => ({ data: profiles, error: null }),
            }),
          }),
        }
      : {
          select: () => ({
            eq: () => ({
              eq: () => ({
                in: async () => ({ data: invites, error: null }),
              }),
            }),
          }),
        },
} as unknown as SupabaseClient<Database>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  profiles = [];
  invites = [];
  getUserById.mockImplementation(async (id: string) => ({
    data: { user: { email: `${id}@ivanbcn.test` } },
  }));
});

describe("listTrainers", () => {
  it("da el estado de acceso de cada entrenador", async () => {
    profiles = [
      { id: "con-acceso", display_name: "Leo", locale: "es" },
      { id: "pendiente", display_name: "Ana", locale: "en" },
      { id: "caducada", display_name: "Iván", locale: "es" },
    ];
    invites = [
      {
        user_id: "pendiente",
        status: "pending",
        expires_at: "2026-12-10T00:00:00Z",
      },
      {
        user_id: "caducada",
        status: "pending",
        expires_at: "2026-12-01T00:00:00Z",
      },
    ];

    const trainers = await listTrainers(admin, now);

    expect(trainers.map((t) => [t.id, t.access])).toEqual([
      ["con-acceso", "active"],
      ["pendiente", "pending"],
      ["caducada", "expired"],
    ]);
    expect(trainers[1]).toMatchObject({
      displayName: "Ana",
      email: "pendiente@ivanbcn.test",
      locale: "en",
    });
  });

  it("sin entrenadores no consulta nada más", async () => {
    expect(await listTrainers(admin, now)).toEqual([]);
    expect(getUserById).not.toHaveBeenCalled();
  });
});

describe("createTrainer", () => {
  const input = { displayName: "Ana Prueba", email: "ana@ivanbcn.test" };

  it("crea la cuenta sin contraseña, con el email confirmado, y su perfil de entrenador", async () => {
    createUser.mockResolvedValue({
      data: { user: { id: "new-id" } },
      error: null,
    });
    profilesInsert.mockResolvedValue({ error: null });

    expect(await createTrainer(admin, input)).toEqual({
      ok: true,
      trainer: {
        id: "new-id",
        displayName: "Ana Prueba",
        email: "ana@ivanbcn.test",
        locale: "es",
      },
    });
    expect(createUser).toHaveBeenCalledWith({
      email: "ana@ivanbcn.test",
      email_confirm: true,
    });
    expect(profilesInsert).toHaveBeenCalledWith({
      id: "new-id",
      role: "trainer",
      display_name: "Ana Prueba",
      locale: "es",
    });
  });

  it("avisa si ya hay una cuenta con ese email", async () => {
    createUser.mockResolvedValue({
      data: { user: null },
      error: { status: 422, code: "email_exists" },
    });

    expect(await createTrainer(admin, input)).toEqual({
      ok: false,
      error: "emailTaken",
    });
    expect(profilesInsert).not.toHaveBeenCalled();
  });

  it("si falla el perfil, borra la cuenta para no dejarla a medias", async () => {
    createUser.mockResolvedValue({
      data: { user: { id: "new-id" } },
      error: null,
    });
    profilesInsert.mockResolvedValue({ error: { code: "23514" } });

    expect(await createTrainer(admin, input)).toEqual({
      ok: false,
      error: "unexpected",
    });
    expect(deleteUser).toHaveBeenCalledWith("new-id");
  });
});
