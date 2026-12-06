-- Datos de prueba para desarrollo local. Se cargan después de las migraciones
-- al crear la base de datos y con `pnpm supabase db reset`.
-- Nunca pongas aquí datos reales ni secretos: los nombres son inventados, los emails usan el
-- dominio reservado .test y la contraseña solo sirve en local.
--
-- F2-04 (#30) · Un admin, 2 entrenadores, 6 clientes, sesiones, notas e invitaciones.
-- Todas las cuentas usan la contraseña `ivanbcn-local-1234`:
--
-- | Email                    | Rol        | Qué tiene                                                 |
-- | ------------------------ | ---------- | --------------------------------------------------------- |
-- | admin@ivanbcn.test       | admin      | -                                                         |
-- | marta@ivanbcn.test       | trainer    | 4 clientes: Lucía, Javier, Nora y Pablo                   |
-- | leo@ivanbcn.test         | trainer    | 2 clientes: Sara y Tomás                                  |
-- | lucia@ivanbcn.test       | client     | Clienta de Marta con acceso, historial y notas            |
-- | sara@ivanbcn.test        | client     | Clienta de Leo con acceso, en inglés                      |
--
-- | Cliente | Entrenador | Acceso                       | Estado    | Datos                         |
-- | ------- | ---------- | ---------------------------- | --------- | ----------------------------- |
-- | Lucía   | Marta      | Con acceso                   | Activa    | 6 sesiones, notas de sesión y generales |
-- | Javier  | Marta      | Invitación pendiente         | Activo    | 3 sesiones, una nota general  |
-- | Nora    | Marta      | Sin acceso (invitación caducada) | Activa | 1 sesión              |
-- | Pablo   | Marta      | Sin acceso                   | Archivado | 45 sesiones antiguas          |
-- | Sara    | Leo        | Con acceso                   | Activa    | 3 sesiones, notas             |
-- | Tomás   | Leo        | Sin acceso                   | Activo    | Sin sesiones                  |
--
-- Las fechas son relativas al día del reset, para que el historial parezca reciente.

-- ---------------------------------------------------------------------------------------------
-- Cuentas (auth.users + auth.identities) y perfiles
-- ---------------------------------------------------------------------------------------------

create function pg_temp.create_user(user_id uuid, user_email text)
returns void
language sql
as $$
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', user_id, 'authenticated', 'authenticated', user_email,
    extensions.crypt('ivanbcn-local-1234', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), user_id, user_id::text, 'email',
    json_build_object('sub', user_id::text, 'email', user_email, 'email_verified', true),
    now(), now(), now()
  );
$$;

select pg_temp.create_user('a0000000-0000-4000-8000-000000000001', 'admin@ivanbcn.test');
select pg_temp.create_user('a0000000-0000-4000-8000-000000000011', 'marta@ivanbcn.test');
select pg_temp.create_user('a0000000-0000-4000-8000-000000000012', 'leo@ivanbcn.test');
select pg_temp.create_user('a0000000-0000-4000-8000-000000000021', 'lucia@ivanbcn.test');
select pg_temp.create_user('a0000000-0000-4000-8000-000000000022', 'sara@ivanbcn.test');

insert into public.profiles (id, role, display_name, locale) values
  ('a0000000-0000-4000-8000-000000000001', 'admin', 'Admin', 'es'),
  ('a0000000-0000-4000-8000-000000000011', 'trainer', 'Marta Ruiz', 'es'),
  ('a0000000-0000-4000-8000-000000000012', 'trainer', 'Leo García', 'es'),
  ('a0000000-0000-4000-8000-000000000021', 'client', 'Lucía', 'es'),
  ('a0000000-0000-4000-8000-000000000022', 'client', 'Sara', 'en');

-- ---------------------------------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------------------------------

insert into public.clients
  (id, trainer_id, user_id, name, email, level, goal, start_date, status)
values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011',
   'a0000000-0000-4000-8000-000000000021', 'Lucía Fernández', 'lucia@ivanbcn.test',
   'intermediate', 'Preparar su primer combate amateur en primavera',
   current_date - 180, 'active'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000011',
   null, 'Javier Moreno', 'javier@ivanbcn.test',
   'beginner', 'Ponerse en forma y aprender la guardia y los golpes básicos',
   current_date - 30, 'active'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000011',
   null, 'Nora Vidal', 'nora@ivanbcn.test',
   'advanced', 'Mejorar el juego de piernas y la defensa',
   current_date - 365, 'active'),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000011',
   null, 'Pablo Serra', null,
   'beginner', null,
   current_date - 400, 'archived'),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000012',
   'a0000000-0000-4000-8000-000000000022', 'Sara Johnson', 'sara@ivanbcn.test',
   'intermediate', 'Build stamina for sparring rounds',
   current_date - 90, 'active'),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000012',
   null, 'Tomás Puig', null,
   'beginner', 'Perder peso y soltar estrés',
   current_date - 3, 'active');

-- ---------------------------------------------------------------------------------------------
-- Sesiones
-- ---------------------------------------------------------------------------------------------

insert into public.training_sessions
  (id, client_id, trainer_id, date, duration_min, type, intensity, objective, to_improve, went_well)
values
  -- Lucía (Marta)
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000011', current_date - 1, 60, 'sparring', 8,
   'Tres asaltos de sparring controlado', 'Baja la mano izquierda después del jab',
   'Buena distancia y salida lateral'),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000011', current_date - 4, 60, 'technique', 6,
   'Combinaciones jab-directo-gancho', 'Rotación de cadera en el gancho', 'Ritmo constante'),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000011', current_date - 8, 45, 'physical', 9,
   'Circuito de resistencia', null, 'Aguantó todo el circuito sin parar'),
  ('c0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000011', current_date - 11, 60, 'bag_mitts', 7,
   'Manoplas: contraataques', 'Respirar al golpear', 'Contras rápidas tras el bloqueo'),
  ('c0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000011', current_date - 15, 75, 'sparring', null,
   'Sparring con compañera de más peso', 'Salir de las cuerdas', null),
  ('c0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000011', current_date - 22, 30, 'other', 3,
   'Movilidad y estiramientos tras una molestia en el hombro', null, null),
  -- Javier (Marta)
  ('c0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000002',
   'a0000000-0000-4000-8000-000000000011', current_date - 2, 60, 'technique', 5,
   'Guardia y desplazamientos', 'Separar más los pies', 'Muy atento a las correcciones'),
  ('c0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000002',
   'a0000000-0000-4000-8000-000000000011', current_date - 9, 60, 'bag_mitts', 6,
   'Jab y directo al saco', 'No cerrar los ojos al golpear', null),
  ('c0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000002',
   'a0000000-0000-4000-8000-000000000011', current_date - 16, 45, 'physical', 7,
   'Comba y core', null, 'Mejoró mucho con la comba'),
  -- Nora (Marta)
  ('c0000000-0000-4000-8000-000000000010', 'b0000000-0000-4000-8000-000000000003',
   'a0000000-0000-4000-8000-000000000011', current_date - 6, 90, 'sparring', 10,
   'Sparring a ritmo de competición', 'Cerrar el ángulo antes de entrar', 'Defensa excelente'),
  -- Pablo (Marta, archivado)
  ('c0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000004',
   'a0000000-0000-4000-8000-000000000011', current_date - 300, 60, 'technique', 4,
   'Primera clase: guardia', null, null),
  ('c0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000004',
   'a0000000-0000-4000-8000-000000000011', current_date - 293, 60, 'physical', 6,
   'Condición física general', null, null),
  -- Sara (Leo)
  ('c0000000-0000-4000-8000-000000000013', 'b0000000-0000-4000-8000-000000000005',
   'a0000000-0000-4000-8000-000000000012', current_date, 60, 'bag_mitts', 8,
   'Rounds on the heavy bag', 'Keep the chin down', 'Strong right hand'),
  ('c0000000-0000-4000-8000-000000000014', 'b0000000-0000-4000-8000-000000000005',
   'a0000000-0000-4000-8000-000000000012', current_date - 5, 60, 'sparring', 7,
   'Light sparring', 'Move the head after punching', null),
  ('c0000000-0000-4000-8000-000000000015', 'b0000000-0000-4000-8000-000000000005',
   'a0000000-0000-4000-8000-000000000012', current_date - 12, 45, 'physical', 9,
   'Interval training', null, 'Great recovery between rounds');

-- Pablo: historial largo (45 sesiones en total) para probar "Ver más" en el detalle. Una cada dos
-- días antes de las dos de arriba, todas después de su alta.
insert into public.training_sessions
  (client_id, trainer_id, date, duration_min, type, intensity, objective)
select 'b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000011',
  current_date - 300 - 2 * n, 60,
  (array['technique', 'physical', 'bag_mitts', 'sparring']::public.session_type[])[n % 4 + 1],
  null, 'Clase ' || (44 - n)
from generate_series(1, 43) as n;

-- ---------------------------------------------------------------------------------------------
-- Notas: de sesión (session_id) y generales (sin sesión)
-- ---------------------------------------------------------------------------------------------

insert into public.notes (client_id, trainer_id, session_id, body, created_at) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011',
   'c0000000-0000-4000-8000-000000000001',
   'Muy buen sparring. La semana que viene subimos a cuatro asaltos.', now() - interval '1 day'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011',
   'c0000000-0000-4000-8000-000000000006',
   'Si vuelve la molestia en el hombro, que lo vea la fisio antes de la próxima sesión.',
   now() - interval '22 days'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011', null,
   'Objetivo del mes: mantener la guardia alta al final de cada asalto.', now() - interval '10 days'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011', null,
   'Revisar en casa los vídeos de juego de piernas que le pasé.', now() - interval '3 days'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000011', null,
   'Necesita guantes propios de 14 oz antes de empezar con el saco pesado.',
   now() - interval '25 days'),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000012',
   'c0000000-0000-4000-8000-000000000013',
   'Great session. Next week we start working on the uppercut.', now()),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000012', null,
   'Remember to bring your own hand wraps.', now() - interval '6 days');

-- ---------------------------------------------------------------------------------------------
-- Enlaces de acceso (invitaciones y recuperaciones). Como en producción, solo se guarda el hash
-- del token. Los tokens tienen el formato real (43 caracteres), así que en local se pueden abrir
-- en http://localhost:3000/access/<token> para ver cada estado:
--
-- | Token                                         | Enlace                  | Estado    |
-- | --------------------------------------------- | ----------------------- | --------- |
-- | seed-leo-recovery-0000000000000000000000000   | Recuperación de Leo     | Pendiente |
-- | seed-javier-invite-000000000000000000000000   | Invitación de Javier    | Pendiente (sin cuenta: F4-03, #60) |
-- | seed-nora-invite-00000000000000000000000000   | Invitación de Nora      | Caducada  |
-- | seed-lucia-invite-0000000000000000000000000   | Invitación de Lucía     | Usada     |
-- | seed-sara-recovery-000000000000000000000000   | Recuperación de Sara    | Revocada  |
-- ---------------------------------------------------------------------------------------------

insert into public.invitations
  (client_id, user_id, type, email, token_hash, status, expires_at, used_at, created_at)
values
  -- Javier: invitación pendiente
  ('b0000000-0000-4000-8000-000000000002', null, 'invite', 'javier@ivanbcn.test',
   encode(extensions.digest('seed-javier-invite-000000000000000000000000', 'sha256'), 'hex'), 'pending',
   now() + interval '5 days', null, now() - interval '2 days'),
  -- Nora: invitación caducada (pendiente con la fecha pasada)
  ('b0000000-0000-4000-8000-000000000003', null, 'invite', 'nora@ivanbcn.test',
   encode(extensions.digest('seed-nora-invite-00000000000000000000000000', 'sha256'), 'hex'), 'pending',
   now() - interval '3 days', null, now() - interval '10 days'),
  -- Lucía: invitación usada (así consiguió el acceso)
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'invite',
   'lucia@ivanbcn.test', encode(extensions.digest('seed-lucia-invite-0000000000000000000000000', 'sha256'), 'hex'), 'used',
   now() - interval '163 days', now() - interval '170 days' + interval '1 hour',
   now() - interval '170 days'),
  -- Sara: recuperación revocada
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000022', 'recovery',
   'sara@ivanbcn.test', encode(extensions.digest('seed-sara-recovery-000000000000000000000000', 'sha256'), 'hex'),
   'revoked', now() - interval '29 days', null, now() - interval '30 days'),
  -- Leo: recuperación pendiente (un entrenador: sin cliente)
  (null, 'a0000000-0000-4000-8000-000000000012', 'recovery', 'leo@ivanbcn.test',
   encode(extensions.digest('seed-leo-recovery-0000000000000000000000000', 'sha256'), 'hex'),
   'pending', now() + interval '20 hours', null, now() - interval '4 hours');
