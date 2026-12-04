"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { saveClient } from "@/lib/clients/save";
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
