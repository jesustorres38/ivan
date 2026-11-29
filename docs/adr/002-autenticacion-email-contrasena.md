# ADR-002: Autenticación con email y contraseña, sin emails

- **Estado:** Aceptada
- **Fecha:** 2026-11-28

## Contexto

La app tiene tres roles (administrador, entrenador y cliente) y las cuentas no se crean por registro público: el administrador da de alta a los entrenadores y cada entrenador invita a sus clientes. Hace falta:

- Iniciar sesión desde el móvil de forma rápida y que la sesión dure semanas.
- Invitar a usuarios nuevos y permitirles recuperar la contraseña.

Pero el proyecto **no tiene dominio propio** en el MVP, y sin dominio no se pueden enviar emails a usuarios: Resend solo envía a la dirección de la cuenta hasta verificar un dominio, y el envío de Supabase Auth requiere SMTP propio en producción. Además, los enlaces de email abiertos en el iPhone suelen abrirse en el navegador del correo y no en la PWA instalada, lo que rompe el flujo.

El entrenador ya se comunica con sus clientes por WhatsApp.

## Decisión

1. **Login con email y contraseña** mediante Supabase Auth. Registro público y confirmación de email **desactivados**. Contraseña mínima de **12 caracteres** (el plan gratuito no detecta contraseñas filtradas, así que se exige longitud). Mensaje de error genérico ("Email o contraseña incorrectos") y límite de intentos.
2. **La app no envía ningún email** en el MVP.
3. **Invitaciones y recuperación de contraseña con enlaces propios de un solo uso**, que el entrenador (o el administrador) comparte por WhatsApp:
   - Token aleatorio; en la base de datos **solo se guarda su hash**, con tipo (`invite` o `recovery`), estado y caducidad.
   - Invitación: caduca en **7 días**. Recuperación: caduca en **24 horas** y cierra las demás sesiones del usuario.
   - El servidor valida el token y crea el usuario o cambia la contraseña con la API de administración de Supabase (clave `service_role`, solo en el servidor).
   - El entrenador puede regenerar y revocar enlaces, y ver su estado (pendiente, usado o caducado).
4. **Sesiones largas y seguras:** cookies httpOnly con `@supabase/ssr`, token de acceso corto con refresco rotativo, middleware de Next.js que refresca la sesión en cada visita y opción "Cerrar sesión en todos los dispositivos".

## Alternativas consideradas

- **Enlace mágico o OTP por email (Supabase Auth estándar):** la opción más cómoda para el usuario, pero exige enviar emails, es decir, dominio propio y SMTP. Además falla con la PWA en iOS.
- **Recuperación por email:** mismo problema de envío; se pospone hasta tener dominio.
- **Login social (Google, Apple):** evita contraseñas, pero no todos los clientes tienen o quieren usar esas cuentas, añade configuración en cada proveedor y no resuelve las invitaciones.
- **OTP por SMS:** tiene coste por mensaje, lo que rompe el presupuesto de 0 €.
- **Passkeys:** buena experiencia y seguridad, pero el soporte en Supabase y en PWA de iOS añade riesgo para el MVP. Candidato para más adelante.

## Consecuencias

**A favor**

- Funciona sin dominio ni proveedor de email, con 0 € de coste.
- Usa el canal que el entrenador y sus clientes ya utilizan (WhatsApp), con el mensaje ya escrito en el idioma del cliente.
- Los gestores de contraseñas y Face ID funcionan con un formulario estándar (`autocomplete` correctos).
- Guardar solo el hash del token hace que una filtración de la base de datos no exponga enlaces válidos.

**En contra / lo que se sacrifica**

- **El usuario no puede recuperar la contraseña por su cuenta:** tiene que pedir un enlace a su entrenador (o el entrenador al administrador). Aceptable con pocos usuarios, no a gran escala.
- **Código de seguridad propio:** generación, hash, caducidad y un solo uso de los tokens son responsabilidad nuestra y necesitan tests específicos.
- **El email no se verifica:** se confía en el email que introduce el entrenador al crear el cliente.
- **El enlace viaja por WhatsApp:** quien tenga acceso a ese chat podría usarlo mientras no caduque; por eso la caducidad es corta y el enlace es de un solo uso y revocable.

**Cuándo revisarla**

- Al comprar un dominio propio: añadir recuperación por email o enlace mágico sobre las mismas cuentas, sin rehacer el sistema (nuevo ADR).
- Si se abre el registro público de entrenadores o el número de usuarios crece hasta que la recuperación manual sea un problema.
