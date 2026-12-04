import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import {
  accessLinkState,
  expiresAt,
  generateToken,
  hashToken,
  isWellFormedToken,
  type AccessLinkState,
  type AccessLinkType,
} from "./token";

/**
 * Servicio de enlaces de acceso: invitaciones y recuperaciones de contraseña de un solo uso que se
 * comparten por WhatsApp (docs/plan.md, "Enlaces de acceso propios").
 *
 * Cada función recibe el cliente de Supabase con el que trabaja:
 * - El entrenador usa el suyo (lib/supabase/server): RLS solo le deja crear y revocar enlaces de
 *   sus clientes, con la caducidad máxima de cada tipo.
 * - El admin y la página pública del enlace usan el de administración (lib/supabase/admin), que
 *   se salta RLS: quien abre el enlace todavía no tiene sesión.
 */

type Db = SupabaseClient<Database>;

/** A quién es el enlace. Uno de los dos ids es obligatorio (lo exige también la base de datos). */
export type AccessLinkTarget = {
  type: AccessLinkType;
  email: string;
  /** Cliente del entrenador. Vacío en los enlaces de entrenadores. */
  clientId?: string | null;
  /** Cuenta que ya existe. Vacío en la invitación de un cliente que aún no tiene cuenta. */
  userId?: string | null;
};

/** Lo que el servidor necesita de un enlace válido. Nunca incluye el hash. */
export type AccessLink = {
  id: string;
  type: AccessLinkType;
  email: string;
  clientId: string | null;
  userId: string | null;
  expiresAt: Date;
};

export type AccessLinkLookup =
  | { state: "valid"; link: AccessLink }
  | { state: "invalid" | Exclude<AccessLinkState, "pending"> };

const columns = "id, type, email, client_id, user_id, status, expires_at";

type Row = Pick<
  Database["public"]["Tables"]["invitations"]["Row"],
  "id" | "type" | "email" | "client_id" | "user_id" | "status" | "expires_at"
>;

function toAccessLink(row: Row): AccessLink {
  return {
    id: row.id,
    type: row.type,
    email: row.email,
    clientId: row.client_id,
    userId: row.user_id,
    expiresAt: new Date(row.expires_at),
  };
}

export class AccessLinkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AccessLinkError";
  }
}

/**
 * Crea un enlace y devuelve el token, que solo existe aquí: se muestra una vez para compartirlo y
 * no se puede recuperar. Si la persona ya tenía uno pendiente del mismo tipo, deja de valer
 * (regenerar = revocar el anterior y crear otro).
 */
export async function createAccessLink(
  db: Db,
  target: AccessLinkTarget,
  now = new Date(),
): Promise<{ id: string; token: string; expiresAt: Date }> {
  const clientId = target.clientId ?? null;
  const userId = target.userId ?? null;
  if (!clientId && !userId) {
    throw new AccessLinkError("El enlace necesita un cliente o una cuenta");
  }

  // Mismo criterio que los índices únicos: por cuenta si la hay; si no, por cliente.
  let previous = db
    .from("invitations")
    .update({ status: "revoked" })
    .eq("type", target.type)
    .eq("status", "pending");
  previous = userId
    ? previous.eq("user_id", userId)
    : previous.eq("client_id", clientId!).is("user_id", null);
  const { error: revokeError } = await previous;
  if (revokeError) {
    throw new AccessLinkError("No se ha podido revocar el enlace anterior", {
      cause: revokeError,
    });
  }

  const token = generateToken();
  const { data, error } = await db
    .from("invitations")
    .insert({
      type: target.type,
      email: target.email,
      client_id: clientId,
      user_id: userId,
      token_hash: hashToken(token),
      expires_at: expiresAt(target.type, now).toISOString(),
    })
    .select("id, expires_at")
    .single();
  if (error || !data) {
    throw new AccessLinkError("No se ha podido crear el enlace", {
      cause: error,
    });
  }

  return { id: data.id, token, expiresAt: new Date(data.expires_at) };
}

/**
 * Comprueba un token sin gastarlo, para mostrar la página del enlace. Distingue usado, revocado y
 * caducado para dar un mensaje claro; un token que no existe es "invalid".
 */
export async function findAccessLink(
  db: Db,
  token: string,
  now = new Date(),
): Promise<AccessLinkLookup> {
  if (!isWellFormedToken(token)) return { state: "invalid" };

  const { data, error } = await db
    .from("invitations")
    .select(columns)
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (error) {
    throw new AccessLinkError("No se ha podido comprobar el enlace", {
      cause: error,
    });
  }
  if (!data) return { state: "invalid" };

  const state = accessLinkState(data, now);
  return state === "pending"
    ? { state: "valid", link: toAccessLink(data) }
    : { state };
}

/**
 * Gasta el enlace: lo marca como usado solo si sigue pendiente y sin caducar, en una única
 * sentencia. Si dos peticiones llegan a la vez, solo una lo consigue. Hazlo justo antes de crear
 * la cuenta o cambiar la contraseña, y solo sigue si devuelve "valid".
 */
export async function consumeAccessLink(
  db: Db,
  token: string,
  now = new Date(),
): Promise<AccessLinkLookup> {
  if (!isWellFormedToken(token)) return { state: "invalid" };

  const { data, error } = await db
    .from("invitations")
    .update({ status: "used", used_at: now.toISOString() })
    .eq("token_hash", hashToken(token))
    .eq("status", "pending")
    .gt("expires_at", now.toISOString())
    .select(columns)
    .maybeSingle();
  if (error) {
    throw new AccessLinkError("No se ha podido usar el enlace", {
      cause: error,
    });
  }
  if (data) return { state: "valid", link: toAccessLink(data) };

  // No se ha gastado: se averigua por qué para dar el mensaje adecuado.
  const lookup = await findAccessLink(db, token, now);
  return lookup.state === "valid" ? { state: "invalid" } : lookup;
}

/** Revoca un enlace pendiente. Devuelve false si ya no lo estaba (usado, revocado o no existe). */
export async function revokeAccessLink(db: Db, id: string): Promise<boolean> {
  const { data, error } = await db
    .from("invitations")
    .update({ status: "revoked" })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) {
    throw new AccessLinkError("No se ha podido revocar el enlace", {
      cause: error,
    });
  }
  return data.length > 0;
}

/**
 * Devuelve a pendiente un enlace que se acaba de gastar, si el paso siguiente (crear la cuenta o
 * cambiar la contraseña) ha fallado. Así la persona puede volver a intentarlo con el mismo enlace.
 */
export async function releaseAccessLink(db: Db, id: string): Promise<void> {
  const { error } = await db
    .from("invitations")
    .update({ status: "pending", used_at: null })
    .eq("id", id)
    .eq("status", "used");
  if (error) {
    throw new AccessLinkError("No se ha podido liberar el enlace", {
      cause: error,
    });
  }
}
