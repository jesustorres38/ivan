"use server";

import { redirectTo } from "@/i18n/redirect";
import { z } from "zod";

import type { DeleteState } from "@/components/confirm-delete-button";
import { deleteClientAccount } from "@/lib/accounts/delete";
import { requireRole } from "@/lib/auth/session";
import {
  saveClient,
  setClientStatus,
  type ClientStatus,
} from "@/lib/clients/save";
import {
  clientFieldErrors,
  clientSchema,
  type ClientField,
  type ClientFieldError,
} from "@/lib/clients/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  clientDeletedParam,
  clientPath,
  clientsPath,
} from "@/lib/trainer/routes";

export type ClientFormState = {
  fieldErrors?: Partial<Record<ClientField, ClientFieldError>>;
  error?: "notFound" | "unexpected";
};

const clientIdSchema = z.uuid().nullable();

/**
 * Crea un cliente (clientId null) o edita uno. El navegador ya valida con el mismo esquema, pero
 * aquí se vuelve a validar todo: una Server Action se puede llamar desde fuera del formulario.
 */
export async function saveClientAction(
  clientId: string | null,
  _prev: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  const trainer = await requireRole("trainer");

  // El id llega enlazado desde la página, pero pasa por el navegador
  if (!clientIdSchema.safeParse(clientId).success) return { error: "notFound" };

  const parsed = clientSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    level: formData.get("level") ?? "",
    goal: formData.get("goal") ?? "",
  });
  if (!parsed.success) return { fieldErrors: clientFieldErrors(parsed.error) };

  const result = await saveClient(
    await createClient(),
    trainer.id,
    clientId,
    parsed.data,
  );
  if (!result.ok) {
    return result.error === "emailTaken"
      ? { fieldErrors: { email: "emailTaken" } }
      : { error: result.error };
  }

  return redirectTo(clientPath(result.id));
}

export type ClientStatusState = { error?: "notFound" | "unexpected" };

/**
 * Archiva o reactiva un cliente y vuelve a la lista, con el filtro donde ha quedado. No se pide
 * confirmación: no se pierde nada y se deshace con un toque.
 */
export async function setClientStatusAction(
  clientId: string,
  status: ClientStatus,
): Promise<ClientStatusState> {
  const trainer = await requireRole("trainer");

  // Los argumentos enlazados llegan del navegador
  if (
    !z.uuid().safeParse(clientId).success ||
    (status !== "active" && status !== "archived")
  ) {
    return { error: "notFound" };
  }

  const result = await setClientStatus(
    await createClient(),
    trainer.id,
    clientId,
    status,
  );
  if (!result.ok) return { error: result.error };

  return redirectTo(
    status === "archived" ? `${clientsPath}?status=archived` : clientsPath,
  );
}

/**
 * Borra a un cliente con su cuenta de la app, su historial y sus notas (derecho de supresión,
 * F6-05 #83) y vuelve a la lista con el aviso "Cliente borrado".
 */
export async function deleteClientAction(
  clientId: string,
): Promise<DeleteState> {
  const trainer = await requireRole("trainer");
  // El argumento enlazado llega del navegador
  if (!z.uuid().safeParse(clientId).success) return { error: "notFound" };

  const result = await deleteClientAccount(
    createAdminClient(),
    trainer.id,
    clientId,
  );
  if (!result.ok) return { error: result.error };

  return redirectTo(`${clientsPath}?${clientDeletedParam}=1`);
}
