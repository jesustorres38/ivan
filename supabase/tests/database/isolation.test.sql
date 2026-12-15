-- F2-03 (#29) · Aislamiento entre entrenadores y solo lectura del cliente.
--
-- Matriz: para cada tabla y cada operación (leer, crear, editar, borrar) se comprueba que
-- - el entrenador B no toca nada del entrenador A,
-- - el cliente solo lee lo suyo (ni siquiera lo de otros clientes de su entrenador) y no escribe,
-- - un usuario sin perfil y `anon` no ven nada.
-- Al final se comprueba como postgres que los datos de A siguen intactos.
-- Las reglas de cada rol (lo que sí pueden hacer) están en rls.test.sql.

begin;
select plan(60);

-- ---------------------------------------------------------------------------------------------
-- Datos (como postgres, sin RLS)
-- A: entrenador con c1 (cliente con cuenta a1, sesión s1, notas n1 de sesión y n2 general)
--    y c2 (sin cuenta, sesión s2, invitación pendiente i1).
-- B: entrenador con c3 (cliente con cuenta b1, sesión s3).
-- ---------------------------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com'),
  ('00000000-0000-0000-0000-0000000000a1', 'a1@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'b1@example.com'),
  ('00000000-0000-0000-0000-0000000000ff', 'sin-perfil@example.com');
insert into public.profiles (id, role, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'trainer', 'Entrenador A'),
  ('00000000-0000-0000-0000-00000000000b', 'trainer', 'Entrenador B'),
  ('00000000-0000-0000-0000-0000000000a1', 'client', 'Cliente A1'),
  ('00000000-0000-0000-0000-0000000000b1', 'client', 'Cliente B1');
insert into public.clients (id, trainer_id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
   '00000000-0000-0000-0000-0000000000a1', 'Cliente A1'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a', null, 'Cliente A2'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-00000000000b',
   '00000000-0000-0000-0000-0000000000b1', 'Cliente B1');
insert into public.training_sessions (id, client_id, trainer_id, date, duration_min, type) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1',
   '00000000-0000-0000-0000-00000000000a', '2026-12-01', 60, 'sparring'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c2',
   '00000000-0000-0000-0000-00000000000a', '2026-12-02', 45, 'technique'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c3',
   '00000000-0000-0000-0000-00000000000b', '2026-12-01', 60, 'physical');
insert into public.notes (id, client_id, trainer_id, session_id, body) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1',
   '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000d1', 'Nota de sesión A1'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c1',
   '00000000-0000-0000-0000-00000000000a', null, 'Nota general A1'),
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000c2',
   '00000000-0000-0000-0000-00000000000a', null, 'Nota general A2');
insert into public.invitations (id, client_id, type, email, token_hash, expires_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c2', 'invite',
   'a2@example.com', repeat('a', 64), now() + interval '7 days');

-- Cambia de usuario dentro de la transacción (llamar siempre como postgres, tras `reset role`).
-- Como un login real: abre una sesión en auth.sessions (o reutiliza la del usuario) y la pone en
-- el token, porque RLS exige que siga abierta (20261215121653_rechazar_sesiones_cerradas.sql).
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
declare
  sid uuid;
begin
  select id into sid from auth.sessions where user_id = uid limit 1;
  if sid is null then
    insert into auth.sessions (id, user_id) values (gen_random_uuid(), uid) returning id into sid;
  end if;
  perform set_config('role', 'authenticated', true),
          set_config('request.jwt.claims',
                     json_build_object('sub', uid, 'role', 'authenticated',
                                       'session_id', sid)::text, true);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Entrenador B frente a los datos de A
-- ---------------------------------------------------------------------------------------------

select pg_temp.login('00000000-0000-0000-0000-00000000000b');

-- Leer
select is((select count(*)::int from public.profiles
           where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1')),
          0, 'B no ve los perfiles de A ni de sus clientes');
select is((select count(*)::int from public.clients where trainer_id = '00000000-0000-0000-0000-00000000000a'),
          0, 'B no ve los clientes de A');
select is((select count(*)::int from public.training_sessions
           where trainer_id = '00000000-0000-0000-0000-00000000000a'),
          0, 'B no ve las sesiones de A');
select is((select count(*)::int from public.notes where trainer_id = '00000000-0000-0000-0000-00000000000a'),
          0, 'B no ve las notas de A');
select is((select count(*)::int from public.invitations), 0, 'B no ve las invitaciones de A');
select is((select count(*)::int from public.clients), 1, 'B ve solo su cliente');

-- Crear
select throws_ok(
  $$insert into public.clients (trainer_id, name) values ('00000000-0000-0000-0000-00000000000a', 'X')$$,
  '42501', null, 'B no crea clientes a nombre de A');
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
            '2026-12-03', 60, 'other')$$,
  '42501', null, 'B no crea sesiones a nombre de A');
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b',
            '2026-12-03', 60, 'other')$$,
  '23503', null, 'B no crea sesiones para un cliente de A');
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, body)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'X')$$,
  '42501', null, 'B no crea notas a nombre de A');
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, body)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b', 'X')$$,
  '23503', null, 'B no crea notas para un cliente de A');
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, session_id, body)
    values ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-00000000000b',
            '00000000-0000-0000-0000-0000000000d1', 'X')$$,
  '23503', null, 'B no cuelga notas de una sesión de A');
select throws_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c2', 'invite', 'x@example.com', repeat('b', 64),
            now() + interval '1 day')$$,
  '42501', null, 'B no invita a clientes de A');
select throws_ok(
  $$insert into public.invitations (client_id, user_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1',
            'recovery', 'x@example.com', repeat('c', 64), now() + interval '1 hour')$$,
  '42501', null, 'B no genera recuperaciones para clientes de A');

-- Editar
select is_empty($$update public.profiles set display_name = 'X'
                  where id = '00000000-0000-0000-0000-00000000000a' returning id$$,
                'B no edita el perfil de A');
select is_empty($$update public.clients set name = 'X'
                  where id = '00000000-0000-0000-0000-0000000000c1' returning id$$,
                'B no edita clientes de A');
select is_empty($$update public.training_sessions set duration_min = 1
                  where id = '00000000-0000-0000-0000-0000000000d1' returning id$$,
                'B no edita sesiones de A');
select is_empty($$update public.notes set body = 'X'
                  where id = '00000000-0000-0000-0000-0000000000e1' returning id$$,
                'B no edita notas de A');
select is_empty($$update public.invitations set status = 'revoked'
                  where id = '00000000-0000-0000-0000-0000000000f1' returning id$$,
                'B no revoca invitaciones de A');

-- Borrar
select is_empty($$delete from public.clients
                  where id = '00000000-0000-0000-0000-0000000000c1' returning id$$,
                'B no borra clientes de A');
select is_empty($$delete from public.training_sessions
                  where id = '00000000-0000-0000-0000-0000000000d1' returning id$$,
                'B no borra sesiones de A');
select is_empty($$delete from public.notes
                  where id = '00000000-0000-0000-0000-0000000000e1' returning id$$,
                'B no borra notas de A');
select throws_ok($$delete from public.invitations where id = '00000000-0000-0000-0000-0000000000f1'$$,
                 '42501', null, 'Nadie borra invitaciones');

reset role;

-- ---------------------------------------------------------------------------------------------
-- Cliente A1: solo lee lo suyo y no escribe
-- ---------------------------------------------------------------------------------------------

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');

-- Leer
select results_eq('select id from public.clients',
                  $$values ('00000000-0000-0000-0000-0000000000c1'::uuid)$$,
                  'A1 ve solo su ficha, no la de otros clientes de A');
select results_eq('select id from public.training_sessions',
                  $$values ('00000000-0000-0000-0000-0000000000d1'::uuid)$$,
                  'A1 ve solo sus sesiones');
select results_eq('select id from public.notes order by id',
                  $$values ('00000000-0000-0000-0000-0000000000e1'::uuid),
                           ('00000000-0000-0000-0000-0000000000e2'::uuid)$$,
                  'A1 ve solo sus notas, de sesión y generales');
select is((select count(*)::int from public.invitations), 0, 'A1 no ve invitaciones');
select results_eq('select id from public.profiles order by id',
                  $$values ('00000000-0000-0000-0000-00000000000a'::uuid),
                           ('00000000-0000-0000-0000-0000000000a1'::uuid)$$,
                  'A1 ve solo su perfil y el de su entrenador');

-- Crear
select throws_ok(
  $$insert into public.clients (trainer_id, name) values ('00000000-0000-0000-0000-00000000000a', 'X')$$,
  '42501', null, 'A1 no crea clientes');
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
            '2026-12-03', 60, 'other')$$,
  '42501', null, 'A1 no crea sesiones');
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, body)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'X')$$,
  '42501', null, 'A1 no crea notas');
select throws_ok(
  $$insert into public.invitations (client_id, user_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1',
            'recovery', 'a1@example.com', repeat('d', 64), now() + interval '1 hour')$$,
  '42501', null, 'A1 no crea invitaciones');

-- Editar
select is_empty($$update public.clients set name = 'X' returning id$$, 'A1 no edita su ficha');
select throws_ok($$update public.clients set user_id = null$$,
                 '42501', null, 'A1 no se desvincula de su ficha');
select is_empty($$update public.training_sessions set duration_min = 1 returning id$$,
                'A1 no edita sus sesiones');
select is_empty($$update public.notes set body = 'X' returning id$$, 'A1 no edita sus notas');
select throws_ok($$update public.profiles set role = 'trainer'$$,
                 '42501', null, 'A1 no se cambia el rol');
select is_empty($$update public.profiles set display_name = 'X'
                  where id = '00000000-0000-0000-0000-00000000000a' returning id$$,
                'A1 no edita el perfil de su entrenador');
select lives_ok($$update public.profiles set locale = 'en'
                  where id = '00000000-0000-0000-0000-0000000000a1'$$,
                'A1 sí cambia el idioma de su perfil');

-- Borrar
select is_empty($$delete from public.clients returning id$$, 'A1 no borra su ficha');
select is_empty($$delete from public.training_sessions returning id$$, 'A1 no borra sesiones');
select is_empty($$delete from public.notes returning id$$, 'A1 no borra notas');
select throws_ok($$delete from public.profiles$$, '42501', null, 'A1 no borra perfiles');

reset role;

-- ---------------------------------------------------------------------------------------------
-- Cliente B1: no ve nada de A
-- ---------------------------------------------------------------------------------------------

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is(
  (select count(*)::int from public.clients where trainer_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*)::int from public.training_sessions where trainer_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*)::int from public.notes where trainer_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*)::int from public.profiles
       where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1')),
  0, 'B1 no ve nada de A ni de sus clientes');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Usuario autenticado sin perfil: no ve nada
-- ---------------------------------------------------------------------------------------------

select pg_temp.login('00000000-0000-0000-0000-0000000000ff');
select is(
  (select count(*)::int from public.profiles) + (select count(*)::int from public.clients)
    + (select count(*)::int from public.training_sessions) + (select count(*)::int from public.notes)
    + (select count(*)::int from public.invitations),
  0, 'Un usuario sin perfil no ve nada');
select throws_ok(
  $$insert into public.clients (trainer_id, name) values ('00000000-0000-0000-0000-0000000000ff', 'X')$$,
  '42501', null, 'Un usuario sin perfil no crea clientes');
reset role;

-- ---------------------------------------------------------------------------------------------
-- anon: sin permisos en ninguna tabla ni en el esquema private
-- ---------------------------------------------------------------------------------------------

set local role anon;
select throws_ok('select 1 from public.profiles', '42501', null, 'anon no lee profiles');
select throws_ok('select 1 from public.clients', '42501', null, 'anon no lee clients');
select throws_ok('select 1 from public.training_sessions', '42501', null, 'anon no lee training_sessions');
select throws_ok('select 1 from public.notes', '42501', null, 'anon no lee notes');
select throws_ok('select 1 from public.invitations', '42501', null, 'anon no lee invitations');
select throws_ok('select private.current_user_role()', '42501', null, 'anon no usa el esquema private');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Los datos de A siguen intactos
-- ---------------------------------------------------------------------------------------------

select is((select count(*)::int from public.clients where trainer_id = '00000000-0000-0000-0000-00000000000a'),
          2, 'Siguen los 2 clientes de A');
select is((select count(*)::int from public.training_sessions
           where trainer_id = '00000000-0000-0000-0000-00000000000a' and duration_min > 1),
          2, 'Siguen las 2 sesiones de A sin cambios');
select is((select count(*)::int from public.notes
           where trainer_id = '00000000-0000-0000-0000-00000000000a' and body <> 'X'),
          3, 'Siguen las 3 notas de A sin cambios');
select is((select status::text from public.invitations where id = '00000000-0000-0000-0000-0000000000f1'),
          'pending', 'La invitación de A sigue pendiente');
select is((select name from public.clients where id = '00000000-0000-0000-0000-0000000000c1'),
          'Cliente A1', 'El nombre del cliente de A no ha cambiado');
select is((select user_id from public.clients where id = '00000000-0000-0000-0000-0000000000c1'),
          '00000000-0000-0000-0000-0000000000a1'::uuid, 'A1 sigue vinculado a su ficha');
select is((select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
          'client', 'A1 sigue siendo cliente');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
          'Entrenador A', 'El perfil de A no ha cambiado');

select * from finish();
rollback;
