"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { createAccessLink } from "@/lib/access-links/service";
import { accessLinkUrl, firstName } from "@/lib/access-links/share";
import type { AccessLinkType } from "@/lib/access-links/token";
import type { DeleteState } from "@/components/confirm-delete-button";
import { deleteTrainerAccount } from "@/lib/accounts/delete";
import { createTrainer } from "@/lib/admin/trainers";
import { requireRole } from "@/lib/auth/session";
import { getTranslatorFor } from "@/i18n/translator";
import { createAdminClient } from "@/lib/supabase/admin";

/** Enlace listo para compartir. El token solo existe aquí: no se puede volver a ver. */
export type ShareableLink = {
  type: AccessLinkType;
  trainerName: string;
  url: string;
  /** Mensaje para WhatsApp, en el idioma del entrenador. */
  message: string;
};

export type CreateTrainerState = {
  error?: "invalid" | "emailTaken" | "unexpected";
  link?: ShareableLink;
  /** Para no obligar a escribirlo todo otra vez tras un error. */
  values?: { displayName: string; email: string };
};

export type GenerateLinkState = {
  error?: "unexpected";
  link?: ShareableLink;
};

const trainerSchema = z.object({
  displayName: z.string().trim().min(1).max(100),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email())
    .pipe(z.string().max(254)),
});

/** Da de alta a un entrenador y devuelve su enlace de alta (7 días). */
export async function createTrainerAction(
  _prev: CreateTrainerState,
  formData: FormData,
): Promise<CreateTrainerState> {
  // Las Server Actions se pueden llamar desde fuera de la página: se comprueba el rol aquí.
  await requireRole("admin");

  const values = {
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  const parsed = trainerSchema.safeParse(values);
  if (!parsed.success) return { error: "invalid", values };

  const admin = createAdminClient();
  const result = await createTrainer(admin, parsed.data);
  if (!result.ok) return { error: result.error, values };

  try {
    const link = await shareableLink("invite", result.trainer);
    refresh();
    return { link };
  } catch (error) {
    console.error("Entrenador creado sin enlace de alta", { error });
    refresh();
    return { error: "unexpected" };
  }
}

/**
 * Genera un enlace nuevo para un entrenador: de alta si aún no tiene contraseña, o de
 * recuperación (24 horas) si la ha olvidado. El anterior del mismo tipo deja de valer.
 */
export async function generateLinkAction(
  trainerId: string,
  type: AccessLinkType,
): Promise<GenerateLinkState> {
  await requireRole("admin");

  // Los argumentos enlazados llegan del navegador: se comprueba que es un entrenador.
  const admin = createAdminClient();
  const [{ data: profile }, { data: auth }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, display_name, locale, role")
      .eq("id", trainerId)
      .maybeSingle(),
    admin.auth.admin.getUserById(trainerId),
  ]);
  if (
    profile?.role !== "trainer" ||
    !auth.user?.email ||
    (type !== "invite" && type !== "recovery")
  ) {
    return { error: "unexpected" };
  }

  try {
    const link = await shareableLink(type, {
      id: profile.id,
      displayName: profile.display_name,
      email: auth.user.email,
      locale: profile.locale,
    });
    refresh();
    return { link };
  } catch (error) {
    console.error("No se ha podido generar el enlace", {
      trainerId,
      type,
      error,
    });
    return { error: "unexpected" };
  }
}

/**
 * Borra a un entrenador con todos sus datos: sus clientes (y las cuentas de estos), sesiones,
 * notas y enlaces (derecho de supresión, F6-05 #83).
 */
export async function deleteTrainerAction(
  trainerId: string,
): Promise<DeleteState> {
  await requireRole("admin");
  // El argumento enlazado llega del navegador; deleteTrainerAccount comprueba que es un entrenador
  if (!z.uuid().safeParse(trainerId).success) return { error: "notFound" };

  const result = await deleteTrainerAccount(createAdminClient(), trainerId);
  if (!result.ok) return { error: result.error };

  refresh();
  return {};
}

async function shareableLink(
  type: AccessLinkType,
  trainer: { id: string; displayName: string; email: string; locale: string },
): Promise<ShareableLink> {
  const { token } = await createAccessLink(createAdminClient(), {
    type,
    email: trainer.email,
    userId: trainer.id,
  });

  const url = await accessLinkUrl(token);

  const t = await getTranslatorFor(trainer.locale, "AdminTrainers.share");
  const name = firstName(trainer.displayName);
  return {
    type,
    trainerName: trainer.displayName,
    url,
    message: t(type, { name, link: url }),
  };
}
