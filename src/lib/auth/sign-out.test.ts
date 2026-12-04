// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signOut, signOutEverywhere } from "./sign-out";

const supabaseSignOut = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signOut: supabaseSignOut } }),
}));

// redirect() de Next.js lanza una excepción para cortar el renderizado; aquí la imitamos.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

describe("signOut", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("cierra solo la sesión de este dispositivo y lleva al login", async () => {
    supabaseSignOut.mockResolvedValue({ error: null });

    await expect(signOut()).rejects.toThrow("REDIRECT:/login");
    expect(supabaseSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("lleva al login aunque falle la red: las cookies ya se han borrado", async () => {
    supabaseSignOut.mockResolvedValue({ error: { status: 0 } });

    await expect(signOut()).rejects.toThrow("REDIRECT:/login");
  });
});

describe("signOutEverywhere", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("cierra todas las sesiones y lleva al login", async () => {
    supabaseSignOut.mockResolvedValue({ error: null });

    await expect(signOutEverywhere()).rejects.toThrow("REDIRECT:/login");
    expect(supabaseSignOut).toHaveBeenCalledWith({ scope: "global" });
  });

  it("si falla, avisa en vez de llevar al login como si hubiera funcionado", async () => {
    supabaseSignOut.mockResolvedValue({
      error: { status: 500, code: "unexpected_failure" },
    });

    await expect(signOutEverywhere()).resolves.toEqual({ error: "unexpected" });
  });
});
