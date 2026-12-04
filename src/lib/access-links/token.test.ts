// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  accessLinkState,
  expiresAt,
  generateToken,
  hashToken,
  isWellFormedToken,
} from "./token";

const now = new Date("2026-12-04T10:00:00Z");

describe("generateToken", () => {
  it("genera tokens de 256 bits seguros en una URL", () => {
    const token = generateToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
  });

  it("no repite tokens", () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateToken));

    expect(tokens.size).toBe(1000);
  });
});

describe("hashToken", () => {
  it("da el SHA-256 en hexadecimal que exige la base de datos", () => {
    // SHA-256 de "abc", vector de prueba del estándar (FIPS 180-2)
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(hashToken(generateToken())).toMatch(/^[0-9a-f]{64}$/);
  });

  it("no contiene el token", () => {
    const token = generateToken();

    expect(hashToken(token)).not.toContain(token);
  });
});

describe("isWellFormedToken", () => {
  it("acepta un token generado", () => {
    expect(isWellFormedToken(generateToken())).toBe(true);
  });

  it.each([
    "",
    "corto",
    "a".repeat(44),
    `${"a".repeat(42)}=`,
    "a/".repeat(21) + "a",
  ])("rechaza %j", (token) => {
    expect(isWellFormedToken(token)).toBe(false);
  });
});

describe("expiresAt", () => {
  it("la invitación caduca a los 7 días", () => {
    expect(expiresAt("invite", now)).toEqual(new Date("2026-12-11T10:00:00Z"));
  });

  it("la recuperación caduca a las 24 horas", () => {
    expect(expiresAt("recovery", now)).toEqual(
      new Date("2026-12-05T10:00:00Z"),
    );
  });
});

describe("accessLinkState", () => {
  const future = "2026-12-04T10:00:01Z";
  const past = "2026-12-04T09:59:59Z";

  it("pendiente y sin caducar", () => {
    expect(
      accessLinkState({ status: "pending", expires_at: future }, now),
    ).toBe("pending");
  });

  it("caducado: pendiente con la fecha pasada", () => {
    expect(accessLinkState({ status: "pending", expires_at: past }, now)).toBe(
      "expired",
    );
  });

  it("caduca justo en expires_at", () => {
    expect(
      accessLinkState(
        { status: "pending", expires_at: now.toISOString() },
        now,
      ),
    ).toBe("expired");
  });

  it.each(["used", "revoked"] as const)(
    "un enlace %s no pasa a caducado",
    (status) => {
      expect(accessLinkState({ status, expires_at: past }, now)).toBe(status);
    },
  );
});
