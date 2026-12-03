-- F2-01 (#27) · Esquema inicial: 5 tablas, enums e índices.
--
-- Modelo de datos de docs/plan.md ("Modelo de datos y seguridad").
-- - Los valores enumerados se guardan como códigos en inglés y se traducen en la interfaz.
-- - RLS se activa aquí sin políticas (todo denegado por defecto). Las políticas y los GRANT a
--   los roles de la API (`anon`, `authenticated`) llegan con F2-02 (#28): como
--   `auto_expose_new_tables` está a `false`, hasta entonces las tablas no son accesibles por la API.

-- ---------------------------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------------------------

create type public.user_role as enum ('admin', 'trainer', 'client');
create type public.client_level as enum ('beginner', 'intermediate', 'advanced');
create type public.client_status as enum ('active', 'archived');
create type public.session_type as enum ('technique', 'sparring', 'physical', 'bag_mitts', 'other');
create type public.invitation_type as enum ('invite', 'recovery');
-- "Caducado" no se guarda: es una invitación `pending` con `expires_at` en el pasado.
create type public.invitation_status as enum ('pending', 'used', 'revoked');

-- ---------------------------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- profiles: uno por usuario con acceso (id = auth.users.id)
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  display_name text not null
    check (char_length(btrim(display_name)) between 1 and 100),
  -- Código de idioma (ISO 639-1). Texto y no enum: añadir un idioma no toca la base de datos.
  locale text not null default 'es'
    check (locale ~ '^[a-z]{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Un perfil por usuario con acceso a la app. id = auth.users.id';

-- ---------------------------------------------------------------------------------------------
-- clients: clientes de cada entrenador
-- ---------------------------------------------------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles (id) on delete cascade,
  -- Vacío = cliente sin acceso a la app. Si se borra su cuenta, el cliente y su historial se quedan.
  user_id uuid unique references public.profiles (id) on delete set null,
  name text not null
    check (char_length(btrim(name)) between 1 and 100),
  email text
    check (email is null or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+$')),
  level public.client_level not null default 'beginner',
  goal text
    check (goal is null or char_length(goal) <= 500),
  start_date date not null default current_date,
  status public.client_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Destino de las claves foráneas compuestas: garantiza que sesiones y notas llevan el mismo
  -- trainer_id que su cliente.
  unique (id, trainer_id)
);

comment on column public.clients.user_id is 'Cuenta del cliente. Vacío = sin acceso a la app';

-- ---------------------------------------------------------------------------------------------
-- training_sessions: sesiones de entrenamiento
-- ---------------------------------------------------------------------------------------------

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null,
  trainer_id uuid not null,
  -- Sin hora, para evitar desfases de zona horaria.
  date date not null,
  duration_min smallint not null
    check (duration_min between 1 and 600),
  type public.session_type not null,
  intensity smallint
    check (intensity between 1 and 10),
  objective text
    check (objective is null or char_length(objective) <= 2000),
  to_improve text
    check (to_improve is null or char_length(to_improve) <= 2000),
  went_well text
    check (went_well is null or char_length(went_well) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, trainer_id)
    references public.clients (id, trainer_id) on delete cascade,
  -- Destino de la clave foránea compuesta de notes.
  unique (id, client_id)
);

-- ---------------------------------------------------------------------------------------------
-- notes: notas por sesión o generales del cliente
-- ---------------------------------------------------------------------------------------------

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null,
  trainer_id uuid not null,
  -- Vacío = nota general del cliente. Si se borra la sesión, se borran sus notas.
  session_id uuid,
  body text not null
    check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, trainer_id)
    references public.clients (id, trainer_id) on delete cascade,
  -- La sesión tiene que ser del mismo cliente que la nota.
  foreign key (session_id, client_id)
    references public.training_sessions (id, client_id) on delete cascade
);

-- ---------------------------------------------------------------------------------------------
-- invitations: enlaces de un solo uso para alta y recuperación de contraseña
-- ---------------------------------------------------------------------------------------------

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  -- Vacío en los enlaces de entrenadores, que no son clientes.
  client_id uuid references public.clients (id) on delete cascade,
  -- Vacío en la invitación de un cliente que todavía no tiene cuenta.
  user_id uuid references public.profiles (id) on delete cascade,
  type public.invitation_type not null,
  email text not null
    check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+$'),
  -- Solo se guarda el hash (SHA-256 en hexadecimal) del token, nunca el token.
  token_hash text not null unique
    check (token_hash ~ '^[0-9a-f]{64}$'),
  status public.invitation_status not null default 'pending',
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  check (client_id is not null or user_id is not null),
  -- La recuperación siempre es de una cuenta que ya existe.
  check (type <> 'recovery' or user_id is not null),
  check ((status = 'used') = (used_at is not null)),
  check (expires_at > created_at)
);

comment on column public.invitations.status is
  'pending, used o revoked. Caducada = pending con expires_at en el pasado';

-- ---------------------------------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------------------------------

-- Lista de clientes del entrenador.
create index clients_trainer_id_idx on public.clients (trainer_id);

-- Historial del cliente (cubre también las búsquedas por client_id).
create index training_sessions_client_id_date_idx
  on public.training_sessions (client_id, date desc);
create index training_sessions_trainer_id_idx on public.training_sessions (trainer_id);

create index notes_client_id_created_at_idx on public.notes (client_id, created_at desc);
create index notes_trainer_id_idx on public.notes (trainer_id);
create index notes_session_id_idx on public.notes (session_id) where session_id is not null;

create index invitations_client_id_idx on public.invitations (client_id);
create index invitations_user_id_idx on public.invitations (user_id);

-- Un solo enlace pendiente por tipo y persona (cuenta o, si aún no tiene, cliente).
create unique index invitations_one_pending_per_user_idx
  on public.invitations (user_id, type)
  where status = 'pending' and user_id is not null;
create unique index invitations_one_pending_per_client_idx
  on public.invitations (client_id, type)
  where status = 'pending' and user_id is null;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger clients_set_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

create trigger training_sessions_set_updated_at
  before update on public.training_sessions
  for each row execute function public.set_updated_at();

create trigger notes_set_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Row Level Security: activado y sin políticas (se deniega todo hasta F2-02)
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.training_sessions enable row level security;
alter table public.notes enable row level security;
alter table public.invitations enable row level security;
