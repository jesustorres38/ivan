# ADR-005: RLS solo con la sesión abierta

- **Estado:** Aceptada
- **Fecha:** 2026-12-15

## Contexto

"Cerrar sesión en todos los dispositivos" (#37) revoca los tokens de refresco y borra las sesiones de `auth.sessions`, pero el **access token (JWT) de otro dispositivo sigue firmado y sin caducar** hasta `jwt_expiry` (3600 s).

La app ya lo rechaza: `getCurrentProfile` llama a `getUser`, que pregunta al servidor de Auth si la sesión sigue viva. El hueco estaba en la base de datos: con una copia de ese token (p. ej. sacada de un móvil perdido) se podía llamar **directamente a la API de Supabase** (PostgREST) durante esa hora como máximo, porque las políticas RLS solo miraban `auth.uid()` y no si la sesión seguía existiendo (#118).

## Decisión

Cada tabla de `public` (`profiles`, `clients`, `training_sessions`, `notes` e `invitations`) tiene además una **política restrictiva** (`as restrictive`, para todas las operaciones) que exige `(select private.session_is_active())`:

- `private.session_is_active()` es `security definer` y comprueba que el `session_id` del JWT sigue en `auth.sessions`, que es del mismo usuario (`auth.uid()`) y que no ha pasado su `not_after`.
- Las políticas restrictivas se combinan con AND con las permisivas, así que **las políticas existentes no cambian**: solo se añade una condición más.
- El `(select ...)` hace que Postgres la evalúe **una vez por consulta** (InitPlan), no una vez por fila.
- `service_role` se salta RLS, así que las operaciones del servidor (alta de usuarios, aceptar invitaciones, cambiar contraseñas) no dependen de esto.

Migración: `supabase/migrations/20261215121653_rechazar_sesiones_cerradas.sql`. Tests: `supabase/tests/database/sessions.test.sql` (pgTAP) y `e2e/sign-out-everywhere.spec.ts`, que llama a PostgREST con el token de otro dispositivo antes y después de cerrar todas las sesiones.

## Alternativas consideradas

- **Bajar `jwt_expiry`** (p. ej. a 5–10 min): reduce la ventana, pero no la cierra, y multiplica las renovaciones de token.
- **Aceptar el riesgo** (ventana de 1 h, hace falta robar el token y RLS sigue limitando los datos a los de ese usuario): el arreglo era pequeño y no cambia ninguna política, así que no compensaba dejar el hueco.

## Consecuencias

- **A favor:** un token de una sesión cerrada deja de leer y escribir en el momento en que se cierra la sesión, también contra la API. Lo comprueban los tests en CI.
- **En contra:** una búsqueda por clave primaria en `auth.sessions` más por consulta. Medido en local (500 repeticiones del historial de un cliente): de 0,48 ms a 0,70 ms por consulta, despreciable frente a la latencia de red. Toda tabla nueva de `public` necesita también su política "solo con la sesión abierta". Los tests pgTAP deben simular el login con una fila en `auth.sessions` y el claim `session_id` (helper `pg_temp.login`).
- **Cuándo revisarla:** si Supabase cambia el formato del JWT (el claim `session_id`) o el esquema de `auth.sessions`, o si el coste por consulta deja de ser despreciable con muchos más datos.
