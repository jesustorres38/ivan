import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Locale } from "@/i18n/routing";
import type { AccessLink } from "@/lib/access-links/service";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;

/**
 * Alta del cliente desde su invitación (F4-03): crea su cuenta con el email del enlace y la vincula
 * a su ficha (`clients.user_id`). Desde ese momento RLS le deja leer todo su historial anterior.
 *
 * Usa el cliente de administración: quien acepta todavía no tiene sesión y `clients.user_id` solo
 * lo puede rellenar el servidor.
 */

/** A quién invita el enlace, para la página de aceptar la invitación. */
export type InvitedClient = { name: string; trainerName: string };

type InviteLink = Pick<AccessLink, "type" | "email" | "clientId" | "userId">;

function sameEmail(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * El cliente de una invitación que todavía se puede aceptar, o null si no: ya tiene cuenta, está
 * archivado o su correo ha cambiado desde que se generó el enlace (la cuenta se crea con el
 * email del enlace, que tiene que seguir siendo el suyo).
 */
export async function findInvitedClient(
  admin: Db,
  link: InviteLink,
): Promise<InvitedClient | null> {
  if (link.type !== "invite" || link.userId || !link.clientId) return null;

  const { data, error } = await admin
    .from("clients")
    .select(
      "name, email, status, user_id, trainer:profiles!clients_trainer_id_fkey(display_name)",
    )
    .eq("id", link.clientId)
    .maybeSingle();
  if (error) {
    throw new Error("No se ha podido leer el cliente invitado", {
      cause: error,
    });
  }
  if (
    !data ||
    data.user_id ||
    data.status !== "active" ||
    !data.email ||
    !sameEmail(data.email, link.email)
  ) {
    return null;
  }
  return { name: data.name, trainerName: data.trainer.display_name };
}

export type CreateClientAccountResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; error: "invalid" | "emailTaken" | "unexpected" };

/**
 * Crea la cuenta del cliente con su contraseña, su perfil y la vincula a su ficha. Si un paso
 * falla, borra la cuenta (el perfil se borra con ella) para no dejar nada a medias. Llámala
 * después de gastar el enlace con consumeAccessLink.
 */
export async function createClientAccount(
  admin: Db,
  link: InviteLink,
  password: string,
  /** Idioma en que acepta la invitación: el de su perfil desde ese momento. */
  locale: Locale,
): Promise<CreateClientAccountResult> {
  let client: InvitedClient | null;
  try {
    client = await findInvitedClient(admin, link);
  } catch (error) {
    console.error("No se ha podido leer el cliente invitado", {
      clientId: link.clientId,
      error,
    });
    return { ok: false, error: "unexpected" };
  }
  if (!client || !link.clientId) return { ok: false, error: "invalid" };

  const { data, error } = await admin.auth.admin.createUser({
    email: link.email,
    password,
    // No enviamos emails: el correo lo escribió su entrenador y el enlace le ha llegado a él.
    email_confirm: true,
  });
  if (error || !data.user) {
    // Ya hay una cuenta con ese correo (otro cliente, un entrenador...)
    if (
      error?.code === "email_exists" ||
      error?.code === "user_already_exists"
    ) {
      return { ok: false, error: "emailTaken" };
    }
    console.error("No se ha podido crear la cuenta del cliente", {
      clientId: link.clientId,
      status: error?.status,
      code: error?.code,
    });
    return { ok: false, error: "unexpected" };
  }
  const userId = data.user.id;

  const { error: profileError } = await admin.from("profiles").insert({
    id: userId,
    role: "client",
    display_name: client.name,
    locale,
  });
  if (profileError) {
    await deleteAccount(admin, userId);
    console.error("No se ha podido crear el perfil del cliente", {
      clientId: link.clientId,
      code: profileError.code,
    });
    return { ok: false, error: "unexpected" };
  }

  // Solo si sigue sin cuenta: si otra petición la ha vinculado antes, esta no pisa nada.
  const { data: linked, error: linkError } = await admin
    .from("clients")
    .update({ user_id: userId })
    .eq("id", link.clientId)
    .is("user_id", null)
    .select("id");
  if (linkError || linked.length === 0) {
    await deleteAccount(admin, userId);
    if (linkError) {
      console.error("No se ha podido vincular la cuenta al cliente", {
        clientId: link.clientId,
        code: linkError.code,
      });
      return { ok: false, error: "unexpected" };
    }
    return { ok: false, error: "invalid" };
  }

  return { ok: true, userId, email: link.email };
}

async function deleteAccount(admin: Db, userId: string) {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("No se ha podido borrar la cuenta a medias", {
      userId,
      status: error.status,
      code: error.code,
    });
  }
}
