"use server";

import { redirect } from "next/navigation";

import {
  consumeAccessLink,
  releaseAccessLink,
  type AccessLinkLookup,
} from "@/lib/access-links/service";
import { loginPath } from "@/lib/auth/routes";
import { newPasswordSchema, type NewPasswordError } from "@/lib/auth/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type LinkProblem = Exclude<AccessLinkLookup["state"], "valid">;

export type SetPasswordState = {
  /** Error del formulario: se puede corregir y volver a enviar. */
  error?: NewPasswordError | "unexpected";
  /** El enlace ha dejado de valer mientras la página estaba abierta. */
  linkProblem?: LinkProblem;
};

/**
 * Crea la contraseña de la cuenta del enlace (alta de entrenador y recuperación) e inicia sesión.
 * Se llama con el token ya enlazado: `setPassword.bind(null, token)`.
 */
export async function setPassword(
  token: string,
  _prev: SetPasswordState,
  formData: FormData,
): Promise<SetPasswordState> {
  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message as NewPasswordError };
  }
  const { password } = parsed.data;

  // Se gasta antes de cambiar nada: si dos peticiones llegan a la vez, solo una sigue.
  const admin = createAdminClient();
  const result = await consumeAccessLink(admin, token);
  if (result.state !== "valid") return { linkProblem: result.state };
  const { link } = result;

  // La invitación de un cliente sin cuenta crea la cuenta y la vincula: llega con F4-03 (#60).
  if (!link.userId) {
    await releaseAccessLink(admin, link.id);
    return { linkProblem: "invalid" };
  }

  const { data, error } = await admin.auth.admin.updateUserById(link.userId, {
    password,
  });
  if (error || !data.user.email) {
    // El enlace vuelve a valer: no es culpa de la persona y puede reintentarlo.
    await releaseAccessLink(admin, link.id);
    console.error("No se ha podido cambiar la contraseña", {
      linkId: link.id,
      status: error?.status,
      code: error?.code,
    });
    return { error: "unexpected" };
  }

  // La contraseña ya está guardada: a partir de aquí, si algo falla, basta con iniciar sesión.
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: data.user.email,
    password,
  });
  if (signInError) redirect(loginPath);

  // Cierra las demás sesiones: tras recuperar la contraseña, nadie más sigue dentro.
  const { error: signOutError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (signOutError) {
    console.error("No se han podido cerrar las demás sesiones", {
      userId: link.userId,
      status: signOutError.status,
      code: signOutError.code,
    });
  }

  // La raíz lleva a la pantalla de inicio de cada rol.
  redirect("/");
}
