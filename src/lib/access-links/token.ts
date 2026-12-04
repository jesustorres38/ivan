import { createHash, randomBytes } from "node:crypto";

import type { Database } from "@/lib/supabase/database.types";

export type AccessLinkType = Database["public"]["Enums"]["invitation_type"];
type AccessLinkStatus = Database["public"]["Enums"]["invitation_status"];

/** Estado que se muestra: "caducado" no se guarda, es un enlace pendiente con la fecha pasada. */
export type AccessLinkState = AccessLinkStatus | "expired";

const HOUR_MS = 60 * 60 * 1000;

/** Vida de cada tipo de enlace (docs/plan.md, "Enlaces de acceso propios"). */
export const lifetimeMs = {
  invite: 7 * 24 * HOUR_MS,
  recovery: 24 * HOUR_MS,
} as const satisfies Record<AccessLinkType, number>;

// 32 bytes aleatorios en base64url: 43 caracteres, sin relleno y seguros en una URL.
const TOKEN_BYTES = 32;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

/** Token nuevo para un enlace. Solo vive en el enlace: en la base de datos se guarda su hash. */
export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** Hash SHA-256 en hexadecimal: el formato que exige la columna `invitations.token_hash`. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Descarta lo que no puede ser un token antes de consultar la base de datos. */
export function isWellFormedToken(token: string): boolean {
  return tokenPattern.test(token);
}

export function expiresAt(type: AccessLinkType, now: Date): Date {
  return new Date(now.getTime() + lifetimeMs[type]);
}

export function accessLinkState(
  link: { status: AccessLinkStatus; expires_at: string },
  now: Date,
): AccessLinkState {
  if (link.status !== "pending") return link.status;
  return new Date(link.expires_at) > now ? "pending" : "expired";
}
