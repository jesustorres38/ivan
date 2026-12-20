// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteClientAction,
  saveClientAction,
  setClientStatusAction,
} from "./actions";

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRole(...args),
}));

const saveClient = vi.fn();
const setClientStatus = vi.fn();
vi.mock("@/lib/clients/save", () => ({
  saveClient: (...args: unknown[]) => saveClient(...args),
  setClientStatus: (...args: unknown[]) => setClientStatus(...args),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));

const deleteClientAccount = vi.fn();
vi.mock("@/lib/accounts/delete", () => ({
  deleteClientAccount: (...args: unknown[]) => deleteClientAccount(...args),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));

const redirect = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirect(path),
}));

// Las rutas llevan el idioma de la petición (src/i18n/redirect.ts).
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));

const CLIENT_ID = "b0000000-0000-4000-8000-000000000001";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    name: "Elena",
    email: "",
    level: "beginner",
    goal: "",
    ...values,
  }))
    data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireRole.mockResolvedValue({ id: "trainer-1", role: "trainer" });
  saveClient.mockResolvedValue({ ok: true, id: CLIENT_ID });
  setClientStatus.mockResolvedValue({ ok: true });
});

describe("saveClientAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(saveClientAction(null, {}, form({}))).rejects.toThrow(
      "REDIRECT",
    );
    expect(requireRole).toHaveBeenCalledWith("trainer");
    expect(saveClient).not.toHaveBeenCalled();
  });

  it("crea el cliente con los datos limpios y lleva a su detalle", async () => {
    await expect(
      saveClientAction(null, {}, form({ email: " Elena@Correo.es " })),
    ).rejects.toThrow(`REDIRECT:/es/clients/${CLIENT_ID}`);

    expect(saveClient).toHaveBeenCalledWith({}, "trainer-1", null, {
      name: "Elena",
      email: "elena@correo.es",
      level: "beginner",
      goal: null,
    });
  });

  it("vuelve a validar en el servidor", async () => {
    await expect(
      saveClientAction(null, {}, form({ name: "", email: "x" })),
    ).resolves.toEqual({
      fieldErrors: { name: "nameRequired", email: "emailInvalid" },
    });
    expect(saveClient).not.toHaveBeenCalled();
  });

  it("un email repetido se muestra en su campo", async () => {
    saveClient.mockResolvedValue({ ok: false, error: "emailTaken" });

    await expect(
      saveClientAction(CLIENT_ID, {}, form({ email: "ana@x.com" })),
    ).resolves.toEqual({ fieldErrors: { email: "emailTaken" } });
  });

  it("rechaza un id de cliente que no es un uuid", async () => {
    await expect(saveClientAction("../otro", {}, form({}))).resolves.toEqual({
      error: "notFound",
    });
    expect(saveClient).not.toHaveBeenCalled();
  });
});

describe("setClientStatusAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/home"));

    await expect(setClientStatusAction(CLIENT_ID, "archived")).rejects.toThrow(
      "REDIRECT",
    );
    expect(setClientStatus).not.toHaveBeenCalled();
  });

  it("al archivar vuelve a la lista con el filtro de archivados", async () => {
    await expect(setClientStatusAction(CLIENT_ID, "archived")).rejects.toThrow(
      "REDIRECT:/es/clients?status=archived",
    );
    expect(setClientStatus).toHaveBeenCalledWith(
      {},
      "trainer-1",
      CLIENT_ID,
      "archived",
    );
  });

  it("al reactivar vuelve a la lista de activos", async () => {
    await expect(setClientStatusAction(CLIENT_ID, "active")).rejects.toThrow(
      /REDIRECT:\/es\/clients$/,
    );
  });

  it("rechaza un id o un estado que no son válidos", async () => {
    await expect(setClientStatusAction("../otro", "archived")).resolves.toEqual(
      { error: "notFound" },
    );
    await expect(
      setClientStatusAction(CLIENT_ID, "deleted" as "active"),
    ).resolves.toEqual({ error: "notFound" });
    expect(setClientStatus).not.toHaveBeenCalled();
  });

  it("muestra el error si no se ha podido guardar", async () => {
    setClientStatus.mockResolvedValue({ ok: false, error: "unexpected" });

    await expect(setClientStatusAction(CLIENT_ID, "archived")).resolves.toEqual(
      { error: "unexpected" },
    );
  });
});

describe("deleteClientAction", () => {
  it("solo la puede usar un entrenador", async () => {
    requireRole.mockRejectedValue(new Error("REDIRECT:/login"));

    await expect(deleteClientAction(CLIENT_ID)).rejects.toThrow("REDIRECT");
    expect(deleteClientAccount).not.toHaveBeenCalled();
  });

  it("rechaza un id que no es un uuid", async () => {
    await expect(deleteClientAction("../otro")).resolves.toEqual({
      error: "notFound",
    });
    expect(deleteClientAccount).not.toHaveBeenCalled();
  });

  it("borra solo clientes del entrenador de la sesión y vuelve a la lista", async () => {
    deleteClientAccount.mockResolvedValue({ ok: true });

    await expect(deleteClientAction(CLIENT_ID)).rejects.toThrow(
      "REDIRECT:/es/clients?clientDeleted=1",
    );
    expect(deleteClientAccount).toHaveBeenCalledWith(
      {},
      "trainer-1",
      CLIENT_ID,
    );
  });

  it("devuelve el error si no se ha podido borrar", async () => {
    deleteClientAccount.mockResolvedValue({ ok: false, error: "notFound" });

    await expect(deleteClientAction(CLIENT_ID)).resolves.toEqual({
      error: "notFound",
    });
  });
});
