-- #118 · Un token cuya sesión ya no existe no lee ni escribe nada (ADR-005).
--
-- Simula lo que pasa tras "Cerrar sesión en todos los dispositivos": Supabase borra las filas de
-- auth.sessions, pero el JWT del otro dispositivo sigue firmado y sin caducar. Se comprueba en las
-- cinco tablas con un entrenador y con un cliente, y también los tokens sin session_id, con la
-- sesión de otro usuario o con una sesión caducada (not_after).

begin;
select plan(26);

-- Datos (como postgres, sin RLS): entrenador A con el cliente c1 (cuenta a1), una sesión de
-- entrenamiento, una nota y una invitación pendiente de c2.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-0000000000a1', 'a1@example.com');
insert into public.profiles (id, role, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'trainer', 'Entrenador A'),
  ('00000000-0000-0000-0000-0000000000a1', 'client', 'Cliente A1');
insert into public.clients (id, trainer_id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
   '00000000-0000-0000-0000-0000000000a1', 'Cliente A1'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a', null, 'Cliente A2');
insert into public.training_sessions (id, client_id, trainer_id, date, duration_min, type) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1',
   '00000000-0000-0000-0000-00000000000a', '2026-12-01', 60, 'sparring');
insert into public.notes (client_id, trainer_id, body) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Nota A1');
insert into public.invitations (client_id, type, email, token_hash, expires_at) values
  ('00000000-0000-0000-0000-0000000000c2', 'invite', 'a2@example.com', repeat('a', 64),
   now() + interval '7 days');

-- Sesiones abiertas: …50 del entrenador, …51 del cliente
insert into auth.sessions (id, user_id) values
  ('00000000-0000-0000-0000-000000000050', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-0000000000a1');

-- Entra con un token concreto: el usuario y el session_id que llevaría el JWT (null = sin claim)
create function pg_temp.use_token(uid uuid, sid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
                    json_strip_nulls(json_build_object('sub', uid, 'role', 'authenticated',
                                                       'session_id', sid))::text, true);
$$;

-- Lo que ve: filas de cada tabla, en este orden
create function pg_temp.visible() returns int[] language sql as $$
  select array[
    (select count(*)::int from public.profiles),
    (select count(*)::int from public.clients),
    (select count(*)::int from public.training_sessions),
    (select count(*)::int from public.notes),
    (select count(*)::int from public.invitations)
  ];
$$;

-- ---------------------------------------------------------------------------------------------
-- Con la sesión abierta, todo sigue como antes
-- ---------------------------------------------------------------------------------------------

select pg_temp.use_token('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000050');
select is(pg_temp.visible(), array[2, 2, 1, 1, 1],
  'entrenador con la sesión abierta: ve su perfil y el del cliente, sus clientes, sesión, nota e invitación');
select is(private.session_is_active(), true, 'session_is_active() es true con la sesión abierta');
reset role;

select pg_temp.use_token('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000051');
select is(pg_temp.visible(), array[2, 1, 1, 1, 0],
  'cliente con la sesión abierta: ve lo suyo y el perfil de su entrenador');
reset role;

-- ---------------------------------------------------------------------------------------------
-- "Cerrar sesión en todos los dispositivos": las sesiones se borran, los tokens no caducan aún
-- ---------------------------------------------------------------------------------------------

delete from auth.sessions
where user_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1');

select pg_temp.use_token('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000050');
select is(pg_temp.visible(), array[0, 0, 0, 0, 0],
  'entrenador con el token de una sesión cerrada: no ve nada');
select is(private.session_is_active(), false, 'session_is_active() es false con la sesión cerrada');

select throws_ok(
  $$insert into public.clients (trainer_id, name)
    values ('00000000-0000-0000-0000-00000000000a', 'Cliente nuevo')$$,
  '42501', null, 'sesión cerrada: no crea clientes');
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
            '2026-12-02', 60, 'technique')$$,
  '42501', null, 'sesión cerrada: no crea sesiones');
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, body)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Otra')$$,
  '42501', null, 'sesión cerrada: no crea notas');
select throws_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c2', 'invite', 'a2@example.com', repeat('c', 64),
            now() + interval '1 day')$$,
  '42501', null, 'sesión cerrada: no crea invitaciones');

-- Editar y borrar no fallan: simplemente no encuentran filas
select is_empty(
  $$update public.clients set name = 'Cambiado' returning id$$,
  'sesión cerrada: no edita clientes');
select is_empty(
  $$update public.training_sessions set duration_min = 1 returning id$$,
  'sesión cerrada: no edita sesiones');
select is_empty(
  $$update public.notes set body = 'Cambiada' returning id$$,
  'sesión cerrada: no edita notas');
select is_empty(
  $$update public.invitations set status = 'revoked' returning id$$,
  'sesión cerrada: no revoca invitaciones');
select is_empty(
  $$update public.profiles set display_name = 'Cambiado' returning id$$,
  'sesión cerrada: no edita su perfil');
select is_empty(
  $$delete from public.notes returning id$$,
  'sesión cerrada: no borra notas');
select is_empty(
  $$delete from public.training_sessions returning id$$,
  'sesión cerrada: no borra sesiones');
select is_empty(
  $$delete from public.clients returning id$$,
  'sesión cerrada: no borra clientes');
reset role;

select pg_temp.use_token('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000051');
select is(pg_temp.visible(), array[0, 0, 0, 0, 0],
  'cliente con el token de una sesión cerrada: no ve nada');
reset role;

-- Nada ha cambiado (como postgres)
select is((select name from public.clients where id = '00000000-0000-0000-0000-0000000000c1'),
  'Cliente A1', 'el cliente sigue intacto');
select is((select count(*)::int from public.notes
           where client_id = '00000000-0000-0000-0000-0000000000c1'),
  1, 'la nota sigue ahí y no hay notas nuevas');
select is((select status::text from public.invitations
           where client_id = '00000000-0000-0000-0000-0000000000c2'),
  'pending', 'la invitación sigue pendiente');

-- ---------------------------------------------------------------------------------------------
-- Otros tokens que no deben valer
-- ---------------------------------------------------------------------------------------------

insert into auth.sessions (id, user_id, not_after) values
  ('00000000-0000-0000-0000-000000000052', '00000000-0000-0000-0000-00000000000a', null),
  ('00000000-0000-0000-0000-000000000053', '00000000-0000-0000-0000-00000000000a',
   now() - interval '1 minute');

select pg_temp.use_token('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000052');
select is(pg_temp.visible(), array[2, 2, 1, 1, 1], 'una sesión nueva vuelve a dar acceso');
reset role;

select pg_temp.use_token('00000000-0000-0000-0000-00000000000a', null);
select is(pg_temp.visible(), array[0, 0, 0, 0, 0], 'un token sin session_id no ve nada');
reset role;

select pg_temp.use_token('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000052');
select is(pg_temp.visible(), array[0, 0, 0, 0, 0],
  'un token con la sesión de otro usuario no ve nada');
reset role;

select pg_temp.use_token('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000053');
select is(pg_temp.visible(), array[0, 0, 0, 0, 0],
  'un token de una sesión caducada (not_after) no ve nada');
reset role;

-- La función no la ejecuta anon
select ok(
  not has_function_privilege('anon', 'private.session_is_active()', 'execute'),
  'anon no puede ejecutar session_is_active()');

select * from finish();
rollback;
