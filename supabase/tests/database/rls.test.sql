-- F2-02 (#28) · Comprueba las reglas de acceso de docs/plan.md con un usuario de cada rol.
-- La batería completa de aislamiento llega con F2-03 (#29).

begin;
select plan(26);

-- Datos (como postgres, sin RLS): admin, entrenadores A y B, cliente de A con cuenta
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000ad', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com'),
  ('00000000-0000-0000-0000-0000000000a1', 'cliente-a1@example.com');
insert into public.profiles (id, role, display_name) values
  ('00000000-0000-0000-0000-0000000000ad', 'admin', 'Admin'),
  ('00000000-0000-0000-0000-00000000000a', 'trainer', 'Entrenador A'),
  ('00000000-0000-0000-0000-00000000000b', 'trainer', 'Entrenador B'),
  ('00000000-0000-0000-0000-0000000000a1', 'client', 'Cliente A1');
insert into public.clients (id, trainer_id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
   '00000000-0000-0000-0000-0000000000a1', 'Cliente A1'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a', null, 'Cliente A2'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-00000000000b', null, 'Cliente B1');
insert into public.training_sessions (client_id, trainer_id, date, duration_min, type) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', '2026-12-01', 60, 'sparring'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a', '2026-12-01', 60, 'technique'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-00000000000b', '2026-12-01', 60, 'physical');
insert into public.notes (client_id, trainer_id, body) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Nota A1'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-00000000000b', 'Nota B1');
insert into public.invitations (client_id, type, email, token_hash, expires_at) values
  ('00000000-0000-0000-0000-0000000000c3', 'invite', 'b1@example.com', repeat('b', 64),
   now() + interval '7 days');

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

-- anon: nada
set local role anon;
select throws_ok('select * from public.clients', '42501', null, 'anon no puede leer clients');
reset role;

-- Entrenador A
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.clients), 2, 'Entrenador: ve solo sus clientes');
select is((select count(*)::int from public.training_sessions), 2, 'Entrenador: ve solo sus sesiones');
select is((select count(*)::int from public.notes), 1, 'Entrenador: ve solo sus notas');
select is((select count(*)::int from public.invitations), 0, 'Entrenador: no ve invitaciones de B');
select is((select count(*)::int from public.profiles), 2, 'Entrenador: ve su perfil y el de su cliente con cuenta');
select lives_ok(
  $$insert into public.clients (trainer_id, name) values ('00000000-0000-0000-0000-00000000000a', 'Nuevo')$$,
  'Entrenador: crea un cliente suyo');
select throws_ok(
  $$insert into public.clients (trainer_id, name) values ('00000000-0000-0000-0000-00000000000b', 'Ajeno')$$,
  '42501', null, 'Entrenador: no crea clientes para otro entrenador');
select throws_ok(
  $$update public.clients set user_id = '00000000-0000-0000-0000-00000000000b'
    where id = '00000000-0000-0000-0000-0000000000c2'$$,
  '42501', null, 'Entrenador: no vincula cuentas a sus clientes');
select is_empty(
  $$update public.clients set name = 'Pirata' where id = '00000000-0000-0000-0000-0000000000c3' returning id$$,
  'Entrenador: no edita clientes de otro entrenador');
select throws_ok(
  $$update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'Nadie cambia su propio rol');
select lives_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c2', 'invite', 'a2@example.com', repeat('a', 64),
            now() + interval '7 days')$$,
  'Entrenador: invita a un cliente suyo sin cuenta');
select throws_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c3', 'invite', 'b1@example.com', repeat('c', 64),
            now() + interval '7 days')$$,
  '42501', null, 'Entrenador: no invita a clientes de otro entrenador');
select throws_ok(
  $$insert into public.invitations (client_id, user_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1',
            'recovery', 'a1@example.com', repeat('d', 64), now() + interval '7 days')$$,
  '42501', null, 'Entrenador: una recuperación no dura más de 24 horas');
select lives_ok(
  $$update public.invitations set status = 'revoked' where client_id = '00000000-0000-0000-0000-0000000000c2'$$,
  'Entrenador: revoca una invitación pendiente');
select is_empty(
  $$update public.invitations set status = 'pending'
    where client_id = '00000000-0000-0000-0000-0000000000c2' returning id$$,
  'Entrenador: no reactiva una invitación revocada');
reset role;

-- Cliente A1
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.clients), 1, 'Cliente: ve solo su ficha');
select is((select count(*)::int from public.training_sessions), 1, 'Cliente: ve solo sus sesiones');
select is((select count(*)::int from public.notes), 1, 'Cliente: ve solo sus notas');
select is((select count(*)::int from public.invitations), 0, 'Cliente: no ve invitaciones');
select is((select count(*)::int from public.profiles), 2, 'Cliente: ve su perfil y el de su entrenador');
select is_empty(
  $$update public.notes set body = 'Editada' returning id$$,
  'Cliente: no edita notas');
select throws_ok(
  $$insert into public.clients (trainer_id, name) values ('00000000-0000-0000-0000-0000000000a1', 'Yo')$$,
  '42501', null, 'Cliente: no crea clientes');
reset role;

-- Admin
select pg_temp.login('00000000-0000-0000-0000-0000000000ad');
select results_eq(
  $$select id from public.profiles
    where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')
    order by id$$,
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid), ('00000000-0000-0000-0000-00000000000b'::uuid)$$,
  'Admin: ve los entrenadores');
select is(
  (select count(*)::int from public.clients) + (select count(*)::int from public.training_sessions)
    + (select count(*)::int from public.notes) + (select count(*)::int from public.invitations),
  0, 'Admin: sin acceso a datos de entrenamiento ni invitaciones');
select is((select count(*)::int from public.profiles where role = 'client'), 0, 'Admin: no ve clientes');
reset role;

select * from finish();
rollback;
