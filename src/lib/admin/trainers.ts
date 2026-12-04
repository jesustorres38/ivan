import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { accessLinkState } from "@/lib/access-links/token";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;

/**
 * Estado del acceso de un entrenador:
 * - `active`: ya ha creado su contraseña (no tiene ninguna invitación pendiente).
 * - `pending`: tiene una invitación sin usar y sin caducar.
 * - `expired`: su invitación ha caducado sin usarse; hay que generar otra.
 */
export type TrainerAccess = "active" | "pending" | "expired";

export type Trainer = {
  id: string;
  displayName: string;
  email: string;
  locale: string;
  access: TrainerAccess;
};

/** Entrenadores dados de alta, por nombre. Usa el cliente de administración (emails de Auth). */
export async function listTrainers(
  admin: Db,
  now = new Date(),
): Promise<Trainer[]> {
  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, display_name, locale")
    .eq("role", "trainer")
    .order("display_name");
  if (error)
    throw new Error("No se han podido leer los entrenadores", { cause: error });
  if (profiles.length === 0) return [];

  const ids = profiles.map((profile) => profile.id);
  const [{ data: invites, error: invitesError }, emails] = await Promise.all([
    admin
      .from("invitations")
      .select("user_id, status, expires_at")
      .eq("type", "invite")
      .eq("status", "pending")
      .in("user_id", ids),
    emailsById(admin, ids),
  ]);
  if (invitesError) {
    throw new Error("No se han podido leer las invitaciones", {
      cause: invitesError,
    });
  }

  return profiles.map((profile) => {
    const invite = invites.find((row) => row.user_id === profile.id);
    return {
      id: profile.id,
      displayName: profile.display_name,
      email: emails.get(profile.id) ?? "",
      locale: profile.locale,
      access: invite
        ? accessLinkState(invite, now) === "pending"
          ? "pending"
          : "expired"
        : "active",
    };
  });
}

async function emailsById(admin: Db, ids: string[]) {
  const emails = new Map<string, string>();
  const results = await Promise.all(
    ids.map((id) => admin.auth.admin.getUserById(id)),
  );
  for (const [index, { data }] of results.entries()) {
    if (data.user?.email) emails.set(ids[index], data.user.email);
  }
  return emails;
}

export type CreateTrainerResult =
  | {
      ok: true;
      trainer: {
        id: string;
        displayName: string;
        email: string;
        locale: string;
      };
    }
  | { ok: false; error: "emailTaken" | "unexpected" };

/**
 * Crea la cuenta (sin contraseña: la elige con su enlace de alta) y su perfil de entrenador. Si
 * el perfil falla, borra la cuenta para no dejar un usuario a medias.
 */
export async function createTrainer(
  admin: Db,
  input: { displayName: string; email: string; locale?: string },
): Promise<CreateTrainerResult> {
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    // No enviamos emails: el email se da por bueno porque lo escribe el admin.
    email_confirm: true,
  });
  if (error || !data.user) {
    if (
      error?.code === "email_exists" ||
      error?.code === "user_already_exists"
    ) {
      return { ok: false, error: "emailTaken" };
    }
    console.error("No se ha podido crear la cuenta del entrenador", {
      status: error?.status,
      code: error?.code,
    });
    return { ok: false, error: "unexpected" };
  }

  const locale = input.locale ?? "es";
  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    role: "trainer",
    display_name: input.displayName,
    locale,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    console.error("No se ha podido crear el perfil del entrenador", {
      code: profileError.code,
    });
    return { ok: false, error: "unexpected" };
  }

  return {
    ok: true,
    trainer: {
      id: data.user.id,
      displayName: input.displayName,
      email: input.email,
      locale,
    },
  };
}
