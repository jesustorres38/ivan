-- F2-02 (#28) · Permisos y políticas RLS para entrenador, cliente y admin.
--
-- Reglas de acceso de docs/plan.md ("Reglas de acceso (RLS)"):
--
-- | Quién      | clients                   | training_sessions y notes         | invitations                                   |
-- | ---------- | ------------------------- | --------------------------------- | --------------------------------------------- |
-- | Entrenador | Leer y escribir los suyos | Leer y escribir los de sus clientes | Crear, reenviar y revocar las de sus clientes |
-- | Cliente    | Leer solo su propio perfil | Leer solo los suyos              | Sin acceso; la aceptación pasa por una función segura |
-- | Admin      | Gestionar entrenadores    | Sin acceso a datos de entrenamiento | Sin acceso                                  |
--
-- Cómo se combinan:
-- - `anon` no tiene ningún permiso: todo exige iniciar sesión.
-- - `authenticated` recibe solo los permisos (GRANT) que necesita, columna a columna en las
--   escrituras: así nadie cambia su propio `role`, ni el `trainer_id` de una fila, ni vincula una
--   cuenta a un cliente (`clients.user_id` solo lo rellena el servidor al aceptar una invitación).
-- - Las políticas RLS deciden qué filas ve y escribe cada uno.
-- - `service_role` (solo en el servidor) se salta RLS. Lo usan las operaciones de administración:
--   crear usuarios y perfiles, aceptar invitaciones y cambiar contraseñas (F2-11 y F2-13).
--
-- El rol se lee de `profiles` con una función SECURITY DEFINER en el esquema `private`, que la
-- API no expone. Evita la recursión de las políticas de `profiles` y se evalúa una vez por consulta
-- gracias al `(select ...)`.

-- ---------------------------------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------------------------------

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create function private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

comment on function private.current_user_role() is
  'Rol del usuario que hace la consulta, o null si no tiene perfil. Solo para políticas RLS';

revoke all on function private.current_user_role() from public;
grant execute on function private.current_user_role() to authenticated, service_role;

-- La función del trigger de updated_at no se llama nunca directamente.
revoke all on function public.set_updated_at() from public;

-- ---------------------------------------------------------------------------------------------
-- Permisos (GRANT)
-- ---------------------------------------------------------------------------------------------

grant select, insert, update, delete on all tables in schema public to service_role;

grant select on public.profiles to authenticated;
grant update (display_name, locale) on public.profiles to authenticated;

grant select, delete on public.clients to authenticated;
grant insert (trainer_id, name, email, level, goal, start_date, status)
  on public.clients to authenticated;
grant update (name, email, level, goal, start_date, status)
  on public.clients to authenticated;

grant select, delete on public.training_sessions to authenticated;
grant insert (client_id, trainer_id, date, duration_min, type, intensity, objective, to_improve,
              went_well)
  on public.training_sessions to authenticated;
grant update (date, duration_min, type, intensity, objective, to_improve, went_well)
  on public.training_sessions to authenticated;

grant select, delete on public.notes to authenticated;
grant insert (client_id, trainer_id, session_id, body) on public.notes to authenticated;
grant update (body) on public.notes to authenticated;

-- Sin DELETE: un enlace se revoca, no se borra. `status` y `used_at` no se eligen al crear.
grant select on public.invitations to authenticated;
grant insert (client_id, user_id, type, email, token_hash, expires_at)
  on public.invitations to authenticated;
grant update (status) on public.invitations to authenticated;

-- ---------------------------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------------------------

create policy "profiles: cada usuario lee el suyo"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: el entrenador lee los de sus clientes"
  on public.profiles for select to authenticated
  using (
    (select private.current_user_role()) = 'trainer'
    and id in (select c.user_id from public.clients c where c.trainer_id = (select auth.uid()))
  );

create policy "profiles: el cliente lee el de su entrenador"
  on public.profiles for select to authenticated
  using (id in (select c.trainer_id from public.clients c where c.user_id = (select auth.uid())));

create policy "profiles: el admin lee los entrenadores"
  on public.profiles for select to authenticated
  using ((select private.current_user_role()) = 'admin' and role = 'trainer');

-- Solo display_name y locale (ver GRANT).
create policy "profiles: cada usuario edita el suyo"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------------------------------------

create policy "clients: el entrenador gestiona los suyos"
  on public.clients for all to authenticated
  using (
    (select private.current_user_role()) = 'trainer'
    and trainer_id = (select auth.uid())
  )
  with check (
    (select private.current_user_role()) = 'trainer'
    and trainer_id = (select auth.uid())
  );

create policy "clients: el cliente lee su ficha"
  on public.clients for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- training_sessions
-- ---------------------------------------------------------------------------------------------

-- La clave foránea (client_id, trainer_id) ya impide usar un cliente de otro entrenador.
create policy "training_sessions: el entrenador gestiona las de sus clientes"
  on public.training_sessions for all to authenticated
  using (
    (select private.current_user_role()) = 'trainer'
    and trainer_id = (select auth.uid())
  )
  with check (
    (select private.current_user_role()) = 'trainer'
    and trainer_id = (select auth.uid())
  );

create policy "training_sessions: el cliente lee las suyas"
  on public.training_sessions for select to authenticated
  using (client_id in (select c.id from public.clients c where c.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- notes
-- ---------------------------------------------------------------------------------------------

create policy "notes: el entrenador gestiona las de sus clientes"
  on public.notes for all to authenticated
  using (
    (select private.current_user_role()) = 'trainer'
    and trainer_id = (select auth.uid())
  )
  with check (
    (select private.current_user_role()) = 'trainer'
    and trainer_id = (select auth.uid())
  );

create policy "notes: el cliente lee las suyas"
  on public.notes for select to authenticated
  using (client_id in (select c.id from public.clients c where c.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- invitations: solo el entrenador, sobre sus clientes. Cliente y admin sin acceso
-- (los enlaces de entrenadores y la aceptación van por el servidor con service_role).
-- ---------------------------------------------------------------------------------------------

create policy "invitations: el entrenador lee las de sus clientes"
  on public.invitations for select to authenticated
  using (
    (select private.current_user_role()) = 'trainer'
    and client_id in (select c.id from public.clients c where c.trainer_id = (select auth.uid()))
  );

-- Invitación: solo a un cliente sin cuenta, 7 días como máximo.
-- Recuperación: solo a la cuenta del propio cliente, 24 horas como máximo.
create policy "invitations: el entrenador crea las de sus clientes"
  on public.invitations for insert to authenticated
  with check (
    (select private.current_user_role()) = 'trainer'
    and exists (
      select 1 from public.clients c
      where c.id = client_id
        and c.trainer_id = (select auth.uid())
        and (
          (type = 'invite' and user_id is null and c.user_id is null
            and expires_at <= now() + interval '7 days')
          or (type = 'recovery' and user_id = c.user_id
            and expires_at <= now() + interval '24 hours')
        )
    )
  );

-- Revocar = pasar de pending a revoked (solo `status`, ver GRANT). Reenviar = revocar y crear otra.
create policy "invitations: el entrenador revoca las de sus clientes"
  on public.invitations for update to authenticated
  using (
    (select private.current_user_role()) = 'trainer'
    and status = 'pending'
    and client_id in (select c.id from public.clients c where c.trainer_id = (select auth.uid()))
  )
  with check (status = 'revoked');
