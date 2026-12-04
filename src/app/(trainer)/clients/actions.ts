"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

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
import { createClient } from "@/lib/supabase/server";
import { clientsPath } from "@/lib/trainer/routes";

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

  // El detalle del cliente llega con F3-04 (#47); de momento se vuelve a la lista
  redirect(clientsPath);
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

  redirect(
    status === "archived" ? `${clientsPath}?status=archived` : clientsPath,
  );
}
