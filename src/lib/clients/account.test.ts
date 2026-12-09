// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { createClientAccount, findInvitedClient } from "./account";

vi.mock("server-only", () => ({}));

type ClientRow = {
  name: string;
  email: string | null;
  status: "active" | "archived";
  user_id: string | null;
  trainer: { display_name: string };
};

const createUser = vi.fn();
const deleteUser = vi.fn();
const profilesInsert = vi.fn();
const clientsUpdate = vi.fn();
let client: ClientRow | null;
let clientError: { code: string } | null;
let linkResult: {
  data: { id: string }[] | null;
  error: { code: string } | null;
};

// Cliente de administración mínimo: solo las consultas que hace el módulo.
const admin = {
  auth: { admin: { createUser, deleteUser } },
  from: (table: string) =>
    table === "profiles"
      ? { insert: profilesInsert }
      : {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: client, error: clientError }),
            }),
          }),
          update: (values: unknown) => {
            clientsUpdate(values);
            return {
              eq: () => ({
                is: () => ({ select: async () => linkResult }),
              }),
            };
          },
        },
} as unknown as SupabaseClient<Database>;

const link = {
  type: "invite" as const,
  email: "iker@ivanbcn.test",
  clientId: "client-1",
  userId: null,
};
const PASSWORD = "una-contraseña-larga";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  client = {
    name: "Iker Sanz",
    email: "Iker@ivanbcn.test",
    status: "active",
    user_id: null,
    trainer: { display_name: "Marta" },
  };
  clientError = null;
  linkResult = { data: [{ id: "client-1" }], error: null };
  createUser.mockResolvedValue({
    data: { user: { id: "user-1" } },
    error: null,
  });
  deleteUser.mockResolvedValue({ error: null });
  profilesInsert.mockResolvedValue({ error: null });
});

describe("findInvitedClient", () => {
  it("da el nombre del cliente y el de su entrenador", async () => {
    await expect(findInvitedClient(admin, link)).resolves.toEqual({
      name: "Iker Sanz",
      trainerName: "Marta",
    });
  });

  it.each([
    ["ya tiene cuenta", { user_id: "otra-cuenta" }],
    ["está archivado", { status: "archived" as const }],
    ["su correo ha cambiado", { email: "otro@ivanbcn.test" }],
    ["ya no tiene correo", { email: null }],
  ])("no vale si %s", async (_, changes) => {
    client = { ...client!, ...changes };
    await expect(findInvitedClient(admin, link)).resolves.toBeNull();
  });

  it("no vale si el cliente ya no existe", async () => {
    client = null;
    await expect(findInvitedClient(admin, link)).resolves.toBeNull();
  });

  it("no vale para enlaces de una cuenta que ya existe", async () => {
    await expect(
      findInvitedClient(admin, { ...link, userId: "user-1" }),
    ).resolves.toBeNull();
    await expect(
      findInvitedClient(admin, { ...link, type: "recovery" }),
    ).resolves.toBeNull();
  });
});

describe("createClientAccount", () => {
  it("crea la cuenta con el email del enlace, su perfil y la vincula al cliente", async () => {
    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: true,
      userId: "user-1",
      email: "iker@ivanbcn.test",
    });

    expect(createUser).toHaveBeenCalledWith({
      email: "iker@ivanbcn.test",
      password: PASSWORD,
      email_confirm: true,
    });
    expect(profilesInsert).toHaveBeenCalledWith({
      id: "user-1",
      role: "client",
      display_name: "Iker Sanz",
      locale: "en",
    });
    expect(clientsUpdate).toHaveBeenCalledWith({ user_id: "user-1" });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("si el cliente ya no se puede invitar, no crea nada", async () => {
    client = { ...client!, user_id: "otra-cuenta" };

    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: false,
      error: "invalid",
    });
    expect(createUser).not.toHaveBeenCalled();
  });

  it("si no se puede leer el cliente, es un error inesperado", async () => {
    clientError = { code: "08006" };

    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
    expect(createUser).not.toHaveBeenCalled();
  });

  it("si ya hay una cuenta con ese correo, lo dice", async () => {
    createUser.mockResolvedValue({
      data: { user: null },
      error: { status: 422, code: "email_exists" },
    });

    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: false,
      error: "emailTaken",
    });
    expect(profilesInsert).not.toHaveBeenCalled();
  });

  it("si falla el perfil, borra la cuenta", async () => {
    profilesInsert.mockResolvedValue({ error: { code: "23514" } });

    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
    expect(deleteUser).toHaveBeenCalledWith("user-1");
    expect(clientsUpdate).not.toHaveBeenCalled();
  });

  it("si otra petición ha vinculado antes una cuenta, borra la nueva", async () => {
    linkResult = { data: [], error: null };

    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: false,
      error: "invalid",
    });
    expect(deleteUser).toHaveBeenCalledWith("user-1");
  });

  it("si falla la vinculación, borra la cuenta", async () => {
    linkResult = { data: null, error: { code: "08006" } };

    await expect(
      createClientAccount(admin, link, PASSWORD, "en"),
    ).resolves.toEqual({
      ok: false,
      error: "unexpected",
    });
    expect(deleteUser).toHaveBeenCalledWith("user-1");
  });
});
