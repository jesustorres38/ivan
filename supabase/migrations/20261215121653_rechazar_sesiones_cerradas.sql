-- #118 · Rechazar en la base de datos los tokens de sesiones cerradas (ADR-005).
--
-- "Cerrar sesión en todos los dispositivos" borra las sesiones de `auth.sessions`, pero el access
-- token (JWT) de otro dispositivo sigue siendo válido hasta que caduca (`jwt_expiry`, 1 h). La app
-- ya lo rechaza (getUser pregunta al servidor de Auth), pero con una copia del token se podía
-- seguir leyendo la API de Supabase (PostgREST) durante esa hora: RLS solo miraba `auth.uid()`.
--
-- Ahora cada tabla tiene además una política RESTRICTIVA: se combina con AND con las demás, así que
-- ninguna fila se lee ni se escribe si la sesión del token ya no existe. Las políticas de
-- 20261203100935_rls_policies.sql no cambian.
--
-- `service_role` se salta RLS: las operaciones del servidor no dependen de esto.

create function private.session_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.sessions s
    where s.id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid
      and s.user_id = (select auth.uid())
      and (s.not_after is null or s.not_after > now())
  );
$$;

comment on function private.session_is_active() is
  'Si la sesión del token (claim session_id) sigue abierta en auth.sessions. Solo para políticas RLS';

revoke all on function private.session_is_active() from public;
grant execute on function private.session_is_active() to authenticated, service_role;

-- Una por tabla. El `(select ...)` hace que se evalúe una sola vez por consulta, no por fila.

create policy "profiles: solo con la sesión abierta"
  on public.profiles as restrictive for all to authenticated
  using ((select private.session_is_active()))
  with check ((select private.session_is_active()));

create policy "clients: solo con la sesión abierta"
  on public.clients as restrictive for all to authenticated
  using ((select private.session_is_active()))
  with check ((select private.session_is_active()));

create policy "training_sessions: solo con la sesión abierta"
  on public.training_sessions as restrictive for all to authenticated
  using ((select private.session_is_active()))
  with check ((select private.session_is_active()));

create policy "notes: solo con la sesión abierta"
  on public.notes as restrictive for all to authenticated
  using ((select private.session_is_active()))
  with check ((select private.session_is_active()));

create policy "invitations: solo con la sesión abierta"
  on public.invitations as restrictive for all to authenticated
  using ((select private.session_is_active()))
  with check ((select private.session_is_active()));
