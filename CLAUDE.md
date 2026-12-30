# CLAUDE.md — ivanbcn

Guía para Claude Code (y para cualquier persona) que trabaje en este repo. Léela entera antes de empezar una tarea.

## Qué es

**ivanbcn** es una PWA multi-entrenador para entrenadores personales de boxeo:

- El **entrenador** gestiona sus clientes y registra sesiones y notas desde el móvil en **menos de 30 segundos**, entre una clase y la siguiente.
- El **cliente** entra por invitación y consulta su historial y las notas del entrenador en **solo lectura**.
- El **administrador** (el desarrollador) da de alta a los entrenadores.

Doble objetivo: producto real para un entrenador amigo y **proyecto de portafolio** que muestre el ciclo completo de desarrollo (diseño, arquitectura, seguridad, testing, CI/CD, observabilidad y documentación). La calidad del proceso importa tanto como el código.

Producción: `https://ivanbcn.netlify.app`. Presupuesto: 0 € en el MVP (todo en planes gratuitos).

## Documentación de referencia

| Archivo | Contenido |
| --- | --- |
| [`docs/plan.md`](docs/plan.md) | Plan completo: alcance, stack, autenticación, modelo de datos, RLS, pantallas, testing, CI/CD, metodología, decisiones y riesgos |
| [`docs/backlog.md`](docs/backlog.md) | Los 69 tickets por fase y épica, con criterios de aceptación |
| [`docs/design-brief.md`](docs/design-brief.md) | Brief enviado al diseñador (Figma) |
| [`docs/desarrollo.md`](docs/desarrollo.md) | Guía de desarrollo y operación: Supabase local, tests, CI, versiones, entornos, secretos, Sentry, idiomas, PWA |

Las issues de GitHub son la fuente de verdad del trabajo pendiente: `gh issue list --milestone "Fase 0 · Fundamentos"`, `gh issue view <n>`.

## Stack

- Gestor de paquetes: **pnpm** (no uses npm ni yarn; ver [ADR-003](docs/adr/003-gestor-de-paquetes-pnpm.md)).
- **TypeScript** estricto, **Next.js 16** (App Router, Server Components, Server Actions, `cacheComponents` activado). Tiene cambios respecto a versiones anteriores: antes de escribir código de Next.js, consulta [`AGENTS.md`](AGENTS.md) y la documentación en `node_modules/next/dist/docs/`.
- **Tailwind CSS v4 + shadcn/ui** (estilo `base-nova`, sobre Base UI; componentes en `src/components/ui`), iconos **Lucide**. Los tokens vienen del design system de Figma.
- **React Hook Form + Zod** (validación compartida cliente/servidor).
- **Supabase**: Postgres, Auth (email + contraseña), **Row Level Security**. Región UE (Fráncfort). Migraciones con Supabase CLI.
- **next-intl** con rutas `/es` y `/en` (ES por defecto). Añadir un idioma = añadir un archivo de mensajes.
- **PWA** con Serwist.
- Tests: **Vitest** + Testing Library, **Playwright** (viewport móvil) + axe, **pgTAP** para RLS.
- Calidad: ESLint, Prettier, Husky + lint-staged, commitlint.
- CI/CD: **GitHub Actions**, **Netlify** (producción solo al publicar versión con release-please; sin deploy previews desde el [ADR-007](docs/adr/007-solo-produccion.md)). **Sentry** para errores.

## Decisiones clave (no cambiar sin un ADR nuevo)

- **Login con email y contraseña.** La app **no envía emails** en el MVP (no hay dominio propio).
- **Invitaciones y recuperación de contraseña** = enlaces propios de un solo uso (token aleatorio, solo se guarda el hash) que el entrenador o el admin comparten por **WhatsApp**. Invitación: 7 días. Recuperación: 24 horas. El servidor los valida y usa la API de administración de Supabase.
- Registro público y confirmación de email **desactivados**. Contraseña mínima de 12 caracteres. Errores de login genéricos.
- Sesiones largas: cookies httpOnly con `@supabase/ssr`, middleware que refresca la sesión, "cerrar sesión en todos los dispositivos".
- **Multi-entrenador desde el inicio**: cada fila de cliente, sesión y nota lleva `trainer_id`; RLS garantiza el aislamiento.
- **RLS solo con la sesión abierta** ([ADR-005](docs/adr/005-rls-solo-con-sesion-abierta.md)): cada tabla de `public` tiene una política restrictiva con `private.session_is_active()`. Una tabla nueva también la necesita.
- Valores enumerados (`type`, `level`, `status`) se guardan como **códigos en inglés** y se traducen en la UI.
- La fecha de la sesión es `date` (sin hora).
- Producción se despliega **solo al publicar una versión** ([ADR-006](docs/adr/006-produccion-al-publicar-version.md)): release-please mantiene un PR de versión; al fusionarlo se crea el tag y la rama `production` avanza hasta él. Netlify publica desde `production`. Está en el plan Free Legacy: 300 minutos de build al mes, sin créditos.
- **Solo local y producción** ([ADR-007](docs/adr/007-solo-produccion.md)): staging y las deploy previews se retiraron tras la v0.3.0. El flujo anterior está documentado en `docs/desarrollo.md`.
- Modo claro solo en el MVP. Sin modo sin conexión, fotos, notificaciones ni gráficas hasta después de la v1.0.

## Modelo de datos

`profiles` (id = auth.users.id, role `admin|trainer|client`, display_name, locale) · `clients` (trainer_id, user_id nullable, name, email nullable, level, goal, start_date, status) · `training_sessions` (client_id, trainer_id, date, duration_min, type `technique|sparring|physical|bag_mitts|other`, intensity 1–10 nullable, objective, to_improve, went_well) · `notes` (client_id, trainer_id, session_id nullable, body) · `invitations` (client_id, user_id, type `invite|recovery`, email, token_hash, status, expires_at, used_at). Detalle y reglas RLS en `docs/plan.md`.

## Cómo trabajamos

1. **Una issue = una rama = un PR.** Rama desde `main`: `feat/<n>-descripcion-corta`, `fix/<n>-…`, `chore/<n>-…`, `docs/<n>-…`.
2. **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`, `ci:`), commits pequeños.
3. El PR incluye **`Closes #<n>`** y la checklist de la Definition of Done. **Squash merge**.
4. Al empezar una issue, **asígnala** a quien la trabaja (abierta + asignada = en curso).
5. Nunca push directo a `main`. Nunca commitear secretos (`.env*` fuera del repo; claves en GitHub Environments y Netlify).
6. Todo cambio de esquema es una **migración versionada**; nunca cambios a mano en el panel de Supabase. Regenerar tipos tras cada migración con `pnpm db:types` (CI lo comprueba). Se aplican solas a producción al publicar una versión (`.github/workflows/migrations.yml`). No hay staging ([ADR-007](docs/adr/007-solo-produccion.md)): CI contra Supabase en Docker es la única prueba previa.
7. La clave `service_role` solo en el servidor.

### Definition of Done

- Criterios de aceptación de la issue cumplidos y probados en un móvil real (si aplica).
- Tests nuevos para lo construido y CI en verde.
- Textos en ES y EN, sin cadenas fijas en componentes.
- Accesible: etiquetas, contraste, uso con teclado.
- README o ADR actualizado si cambia algo importante (`docs/adr/`).

## Fases (milestones de GitHub)

0 Fundamentos · 1 Diseño (en paralelo con 2) · 2 Auth y base de datos · 3 Núcleo del entrenador · 4 Área del cliente · 5 Idiomas, PWA, accesibilidad y ajustes · 6 Producción y beta → **v1.0.0** cuando el entrenador la use 2 semanas sin bloqueos.

## Idioma

La documentación, las issues y los mensajes con el equipo van en **español**. El código (identificadores, nombres de tablas y columnas) en **inglés**. Los commits siguen Conventional Commits con descripción en inglés o español, pero de forma consistente dentro de un PR.
