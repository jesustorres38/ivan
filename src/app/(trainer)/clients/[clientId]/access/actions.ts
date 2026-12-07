"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { DeleteState } from "@/components/confirm-delete-button";
import { createAccessLink } from "@/lib/access-links/service";
import { accessLinkUrl, clientInviteMessage } from "@/lib/access-links/share";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Margen frente a la hora de la base de datos: RLS no deja que una invitación caduque después de
 * now() + 7 días, y el reloj del servidor de la app puede ir un poco por delante. Así caduca un
 * minuto antes y nunca se rechaza por eso.
 */
const CLOCK_MARGIN_MS = 60_000;

export type InviteState = {
  error?:
    "notFound" | "emailRequired" | "hasAccount" | "archived" | "unexpected";
  /**
   * Enlace recién generado. El token solo existe aquí: no se puede volver a ver. `inviteId` dice
   * de qué invitación es, para dejar de mostrarlo si se anula.
   */
  link?: { inviteId: string; url: string; message: string };
};

/**
 * Genera la invitación de un cliente (7 días) y devuelve el enlace con el mensaje de WhatsApp. Si
 * tenía otra pendiente, deja de valer. Hace falta su correo: con él se crea su cuenta al aceptar.
 */
export async function createInviteAction(
  clientId: string,
): Promise<InviteState> {
  // Las Server Actions se pueden llamar desde fuera de la página: se comprueba el rol aquí
  const trainer = await requireRole("trainer");
  if (!z.uuid().safeParse(clientId).success) return { error: "notFound" };

  const supabase = await createClient();
  const { data: client, error } = await supabase
    .from("clients")
    .select("name, email, status, user_id")
    .eq("id", clientId)
    .eq("trainer_id", trainer.id)
    .maybeSingle();
  if (error) {
    console.error("No se ha podido leer el cliente", {
      clientId,
      code: error.code,
    });
    return { error: "unexpected" };
  }
  if (!client) return { error: "notFound" };
  if (client.user_id) return { error: "hasAccount" };
  if (client.status !== "active") return { error: "archived" };
  if (!client.email) return { error: "emailRequired" };

  try {
    // Con el cliente del entrenador: RLS comprueba que es suyo, sin cuenta y como mucho 7 días
    const { id, token } = await createAccessLink(
      supabase,
      { type: "invite", email: client.email, clientId },
      new Date(Date.now() - CLOCK_MARGIN_MS),
    );
    const url = await accessLinkUrl(token);
    // El estado de la pantalla y del detalle pasa a "Invitación pendiente"
    refresh();
    return {
      link: {
        inviteId: id,
        url,
        message: await clientInviteMessage(client.name, url),
      },
    };
  } catch (error) {
    console.error("No se ha podido generar la invitación", { clientId, error });
    return { error: "unexpected" };
  }
}

/**
 * Anula la invitación pendiente de un cliente: su enlace deja de valer. RLS solo deja pasar de
 * pendiente a revocada las de sus clientes. Si no había ninguna pendiente (se acaba de usar o ya
 * se anuló), "notFound".
 */
export async function revokeInviteAction(
  clientId: string,
): Promise<DeleteState> {
  await requireRole("trainer");
  if (!z.uuid().safeParse(clientId).success) return { error: "notFound" };

  const { data, error } = await (
    await createClient()
  )
    .from("invitations")
    .update({ status: "revoked" })
    .eq("client_id", clientId)
    .eq("type", "invite")
    .eq("status", "pending")
    .select("id");
  if (error) {
    console.error("No se ha podido anular la invitación", {
      clientId,
      code: error.code,
    });
    return { error: "unexpected" };
  }
  if (data.length === 0) return { error: "notFound" };

  refresh();
  return {};
}
