-- F2-01 (#27) · Comprueba que el esquema coincide con el modelo de datos de docs/plan.md
-- y que las restricciones de integridad funcionan. Ejecutar con `pnpm supabase test db`.
-- Los tests de aislamiento por RLS llegan con F2-03 (#29).

begin;
select plan(36);

-- Tablas, con RLS activado
select tables_are(
  'public',
  array['profiles', 'clients', 'training_sessions', 'notes', 'invitations']
);
select ok(
  (select bool_and(relrowsecurity) from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'),
  'RLS activado en todas las tablas'
);

-- Enums con códigos en inglés
select enum_has_labels('public', 'user_role', array['admin', 'trainer', 'client']);
select enum_has_labels('public', 'client_level', array['beginner', 'intermediate', 'advanced']);
select enum_has_labels('public', 'client_status', array['active', 'archived']);
select enum_has_labels(
  'public', 'session_type', array['technique', 'sparring', 'physical', 'bag_mitts', 'other']
);
select enum_has_labels('public', 'invitation_type', array['invite', 'recovery']);
select enum_has_labels('public', 'invitation_status', array['pending', 'used', 'revoked']);

-- Columnas
select columns_are('public', 'profiles',
  array['id', 'role', 'display_name', 'locale', 'created_at', 'updated_at']);
select columns_are('public', 'clients',
  array['id', 'trainer_id', 'user_id', 'name', 'email', 'level', 'goal', 'start_date', 'status',
        'created_at', 'updated_at']);
select columns_are('public', 'training_sessions',
  array['id', 'client_id', 'trainer_id', 'date', 'duration_min', 'type', 'intensity', 'objective',
        'to_improve', 'went_well', 'created_at', 'updated_at']);
select columns_are('public', 'notes',
  array['id', 'client_id', 'trainer_id', 'session_id', 'body', 'created_at', 'updated_at']);
select columns_are('public', 'invitations',
  array['id', 'client_id', 'user_id', 'type', 'email', 'token_hash', 'status', 'expires_at',
        'used_at', 'created_at']);
select col_type_is('public', 'training_sessions', 'date', 'date', 'La fecha de la sesión es date');

-- Índices del plan
select has_index('public', 'clients', 'clients_trainer_id_idx', array['trainer_id']);
select has_index('public', 'training_sessions', 'training_sessions_trainer_id_idx', array['trainer_id']);
select is(
  (select indexdef from pg_indexes
    where schemaname = 'public' and indexname = 'training_sessions_client_id_date_idx'),
  'CREATE INDEX training_sessions_client_id_date_idx ON public.training_sessions '
    || 'USING btree (client_id, date DESC)',
  'Índice del historial en (client_id, date desc)'
);

-- Datos mínimos: dos entrenadores con un cliente cada uno
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com');
insert into public.profiles (id, role, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'trainer', 'A'),
  ('00000000-0000-0000-0000-00000000000b', 'trainer', 'B');
insert into public.clients (id, trainer_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Cliente A'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000b', 'Cliente B');
insert into public.training_sessions (id, client_id, trainer_id, date, duration_min, type) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1',
   '00000000-0000-0000-0000-00000000000a', '2026-12-01', 60, 'sparring');

-- Integridad entre entrenador, cliente y sesión
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b',
            '2026-12-01', 60, 'technique')$$,
  '23503', null, 'Una sesión no puede llevar un trainer_id distinto al de su cliente'
);
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, session_id, body)
    values ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000b',
            '00000000-0000-0000-0000-0000000000d1', 'Nota')$$,
  '23503', null, 'Una nota no puede apuntar a una sesión de otro cliente'
);
select lives_ok(
  $$insert into public.notes (client_id, trainer_id, body)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
            'Nota general')$$,
  'Una nota sin sesión es una nota general del cliente'
);

-- Restricciones de valores
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type, intensity)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
            '2026-12-01', 60, 'technique', 11)$$,
  '23514', null, 'La intensidad va de 1 a 10'
);
select throws_ok(
  $$insert into public.training_sessions (client_id, trainer_id, date, duration_min, type)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
            '2026-12-01', 60, 'boxing')$$,
  '22P02', null, 'El tipo de sesión tiene que ser un código válido'
);
select throws_ok(
  $$insert into public.notes (client_id, trainer_id, body)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', '   ')$$,
  '23514', null, 'Una nota no puede estar vacía'
);

-- Email del cliente: opcional, único por entrenador y sin distinguir mayúsculas
select lives_ok(
  $$insert into public.clients (trainer_id, name, email) values
    ('00000000-0000-0000-0000-00000000000a', 'Sin email 1', null),
    ('00000000-0000-0000-0000-00000000000a', 'Sin email 2', null),
    ('00000000-0000-0000-0000-00000000000a', 'Ana', 'ana@example.com')$$,
  'Varios clientes sin email y uno con email'
);
select throws_ok(
  $$insert into public.clients (trainer_id, name, email)
    values ('00000000-0000-0000-0000-00000000000a', 'Ana otra vez', 'ana@example.com')$$,
  '23505', null, 'Un entrenador no puede tener dos clientes con el mismo email'
);
select throws_ok(
  $$insert into public.clients (trainer_id, name, email)
    values ('00000000-0000-0000-0000-00000000000a', 'ANA', 'ANA@example.com')$$,
  '23505', null, 'El email es único aunque cambien las mayúsculas'
);
select lives_ok(
  $$insert into public.clients (trainer_id, name, email)
    values ('00000000-0000-0000-0000-00000000000b', 'Ana', 'ana@example.com')$$,
  'Dos entrenadores pueden tener un cliente con el mismo email'
);

-- Invitaciones
select lives_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c1', 'invite', 'cliente@example.com',
            repeat('a', 64), now() + interval '7 days')$$,
  'Invitación de un cliente sin cuenta'
);
select throws_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c1', 'invite', 'cliente@example.com',
            repeat('b', 64), now() + interval '7 days')$$,
  '23505', null, 'Solo un enlace pendiente por tipo y persona'
);
select throws_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c2', 'invite', 'otro@example.com',
            'token-en-claro', now() + interval '7 days')$$,
  '23514', null, 'Solo se guarda el hash del token'
);
select throws_ok(
  $$insert into public.invitations (client_id, type, email, token_hash, expires_at)
    values ('00000000-0000-0000-0000-0000000000c2', 'recovery', 'otro@example.com',
            repeat('c', 64), now() + interval '1 day')$$,
  '23514', null, 'La recuperación necesita una cuenta'
);
select throws_ok(
  $$update public.invitations set status = 'used'
    where client_id = '00000000-0000-0000-0000-0000000000c1'$$,
  '23514', null, 'Una invitación usada tiene used_at'
);

-- updated_at automático
update public.clients set name = 'Cliente A2', updated_at = '2000-01-01'
  where id = '00000000-0000-0000-0000-0000000000c1';
select ok(
  (select updated_at > '2000-01-01' from public.clients
    where id = '00000000-0000-0000-0000-0000000000c1'),
  'updated_at se actualiza solo'
);

-- Borrar una sesión borra sus notas, pero no las generales del cliente
insert into public.training_sessions (id, client_id, trainer_id, date, duration_min, type) values
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1',
   '00000000-0000-0000-0000-00000000000a', '2026-12-02', 45, 'technique');
insert into public.notes (client_id, trainer_id, session_id, body) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
   '00000000-0000-0000-0000-0000000000d2', 'Nota de la sesión');
delete from public.training_sessions where id = '00000000-0000-0000-0000-0000000000d2';
select is(
  (select count(*)::int from public.notes
    where session_id = '00000000-0000-0000-0000-0000000000d2'),
  0, 'Borrar una sesión borra sus notas'
);
select is(
  (select count(*)::int from public.notes
    where client_id = '00000000-0000-0000-0000-0000000000c1' and session_id is null),
  1, 'Borrar una sesión no borra las notas generales del cliente'
);

-- Borrado en cascada (RGPD): borrar el cliente borra sesiones, notas e invitaciones
delete from public.clients where id = '00000000-0000-0000-0000-0000000000c1';
select is(
  (select count(*)::int from public.training_sessions
    where client_id = '00000000-0000-0000-0000-0000000000c1')
    + (select count(*)::int from public.notes
       where client_id = '00000000-0000-0000-0000-0000000000c1')
    + (select count(*)::int from public.invitations
       where client_id = '00000000-0000-0000-0000-0000000000c1'),
  0, 'Borrar un cliente borra sus sesiones, notas e invitaciones'
);

select * from finish();
rollback;
