# ivanbcn

**PWA para entrenadores personales de boxeo.** El entrenador registra las sesiones y notas de sus clientes desde el móvil en menos de 30 segundos, entre una clase y la siguiente. Cada cliente consulta su historial.

Producción: <https://ivanbcn.netlify.app> · Versión actual en [`CHANGELOG.md`](CHANGELOG.md)

Es un producto real para un entrenador y, a la vez, un **proyecto de portafolio**. Muestra el ciclo completo de desarrollo, de principio a fin: diseño, arquitectura, seguridad, testing, CI/CD, observabilidad y documentación. Todo funciona en planes gratuitos: 0 € al mes.

<table>
  <tr>
    <td><img src="docs/screenshots/02-clientes.png" alt="Lista de clientes del entrenador, con un botón para registrar una sesión en cada uno" width="200"></td>
    <td><img src="docs/screenshots/04-nueva-sesion.png" alt="Formulario de nueva sesión: fecha, duración, tipo e intensidad con botones grandes" width="200"></td>
    <td><img src="docs/screenshots/03-detalle-cliente.png" alt="Ficha de una clienta con su nivel, su objetivo y el historial de sesiones" width="200"></td>
    <td><img src="docs/screenshots/07-inicio-cliente.png" alt="Inicio de la clienta: notas de su entrenadora e historial, en solo lectura" width="200"></td>
  </tr>
  <tr>
    <td align="center">Clientes</td>
    <td align="center">Nueva sesión</td>
    <td align="center">Ficha del cliente</td>
    <td align="center">Área del cliente</td>
  </tr>
</table>

Más pantallas en [`docs/screenshots/`](docs/screenshots/): login, detalle de sesión, acceso del cliente y administración en escritorio. El diseño original de cada una (Figma y Stitch) está en [`docs/designs/`](docs/designs/README.md).

## Qué hace

| Rol | Puede |
| --- | --- |
| **Entrenador** | Crear, editar, archivar y borrar clientes. Registrar sesiones (duración, tipo, intensidad, objetivo, qué mejorar y qué va bien) con notas visibles para el cliente. Invitar al cliente con un enlace para WhatsApp |
| **Cliente** | Entrar por invitación y consultar su historial y las notas de su entrenador, en solo lectura |
| **Administrador** | Dar de alta a los entrenadores, generarles enlaces de acceso y borrar sus cuentas |

Además: ES y EN, instalable en Android y en iPhone, accesible (WCAG 2.2 AA), sesiones largas con «cerrar sesión en todos los dispositivos», y política de privacidad con derecho de supresión.

## Arquitectura

```mermaid
flowchart LR
  subgraph Movil["Móvil · PWA"]
    UI["React 19<br/>Server Components"]
    SW["Service worker<br/>(solo estáticos)"]
  end

  subgraph Netlify
    Proxy["Proxy<br/>idioma y sesión"]
    Next["Next.js 16<br/>Server Components<br/>Server Actions"]
  end

  subgraph Supabase["Supabase · UE (Fráncfort)"]
    Auth["Auth<br/>email + contraseña"]
    DB[("Postgres<br/>RLS en cada tabla")]
  end

  subgraph GitHub
    CI["Actions: CI, release-please,<br/>migraciones"]
  end

  UI -- "cookies httpOnly" --> Proxy --> Next
  Next -- "sesión del usuario (RLS)" --> DB
  Next -- "clave secreta: solo servidor" --> Auth
  Auth --- DB
  Next -. "errores sin datos personales" .-> Sentry
  UI -.-> Sentry
  CI -- "migraciones · pg_dump cifrado" --> DB
  CI -- "rama production" --> Netlify
```

- **No hay cliente de Supabase en el navegador.** La sesión vive en cookies httpOnly y todo el acceso a datos pasa por Server Components y Server Actions. El JavaScript del navegador nunca ve un token.
- **La base de datos es la última barrera.** Cada tabla tiene Row Level Security: un entrenador solo ve sus clientes y un cliente solo lo suyo. Una política restrictiva más exige además que la sesión siga abierta ([ADR-005](docs/adr/005-rls-solo-con-sesion-abierta.md)), así que un token robado deja de servir al cerrar sesión en todos los dispositivos.
- **Sin emails.** No hay dominio propio, así que invitaciones y recuperaciones son enlaces de un solo uso que se comparten por WhatsApp. Se guarda solo el hash del token, y caducan en 7 días o en 24 horas ([ADR-002](docs/adr/002-autenticacion-email-contrasena.md)).
- **Modelo de datos:** `profiles` (admin, trainer o client) · `clients` · `training_sessions` · `notes` · `invitations`. Cada fila lleva su `trainer_id`: la app es multi-entrenador desde el principio.

## Decisiones

Cada decisión importante tiene su ADR en [`docs/adr/`](docs/adr/README.md):

| ADR | Decisión |
| --- | --- |
| [001](docs/adr/001-stack-tecnico.md) | Stack técnico: Next.js, Supabase, Tailwind y shadcn/ui, Netlify |
| [002](docs/adr/002-autenticacion-email-contrasena.md) | Email y contraseña, sin emails: enlaces propios por WhatsApp |
| [003](docs/adr/003-gestor-de-paquetes-pnpm.md) | pnpm como gestor de paquetes |
| [005](docs/adr/005-rls-solo-con-sesion-abierta.md) | RLS que rechaza los tokens de sesiones cerradas |
| [006](docs/adr/006-produccion-al-publicar-version.md) | Producción solo al publicar una versión (sustituye a la [004](docs/adr/004-produccion-en-cada-merge.md)) |

El razonamiento completo, con el alcance, los riesgos y lo que se dejó fuera del MVP, está en [`docs/plan.md`](docs/plan.md).

## Calidad y seguridad

- **Tests en cuatro capas**, todas en CI:
  - Más de 500 unitarios y de componentes (Vitest y Testing Library).
  - Unos 90 E2E en un móvil emulado (Playwright, Pixel 7), contra Supabase local.
  - Unos 150 de base de datos (pgTAP) que prueban, rol a rol, qué puede leer y escribir cada uno y que ningún entrenador toca los datos de otro.
  - Un barrido de accesibilidad con axe de todas las pantallas, en los dos idiomas.
- **Rendimiento:** Lighthouse móvil ≥ 90 en rendimiento y 100 en accesibilidad en todas las pantallas. Un E2E vigila que nada salte al cargar (CLS < 0,1).
- **Idiomas comprobados en tres capas:** ESLint prohíbe texto fijo en el JSX, los tipos rechazan claves que no existen y un test compara ES y EN clave a clave.
- **Secretos:** gitleaks revisa el historial en cada PR. Las claves viven en GitHub Environments y en Netlify, y las acciones de CI están fijadas por SHA.
- **Observabilidad sin datos personales:** Sentry recibe los errores con usuario, cookies, cabeceras, query strings y emails eliminados, y un test lo comprueba.
- **Copias:** `pg_dump` mensual de producción, cifrado con [age](https://age-encryption.org/) y guardado fuera de GitHub. Hasta que el repo se hizo público, una copia diaria en Actions ([ADR-008](docs/adr/008-copia-manual-mensual.md)). La restauración se ha probado ([`docs/backups.md`](docs/backups.md)).

## Cómo se trabaja

- **Una issue = una rama = un PR**, con criterios de aceptación y una Definition of Done ([`CLAUDE.md`](CLAUDE.md)). El trabajo está en [issues](https://github.com/jesustorres38/ivan/issues) agrupadas por fases ([`docs/backlog.md`](docs/backlog.md)).
- **Conventional Commits** comprobados por commitlint; Husky y lint-staged pasan ESLint y Prettier antes de cada commit.
- **Entrega continua con versiones:**
  - Cada PR pasa CI contra Supabase en Docker: lint, tipos, unitarios, pgTAP de RLS, build y E2E.
  - release-please mantiene el PR de la siguiente versión. Al publicarla, se aplican las migraciones a producción y la rama `production` avanza.
  - Durante el desarrollo hubo además un entorno de **staging**: deploy preview por PR contra su propio Supabase y migraciones ensayadas allí en cada merge. Se retiró al terminar el proyecto ([ADR-007](docs/adr/007-solo-produccion.md), [cómo funcionaba](docs/desarrollo.md#cómo-trabajábamos-con-staging-hasta-v030)).
- **Desarrollado con [Claude Code](https://claude.com/claude-code)** como asistente, con las reglas del repo en [`CLAUDE.md`](CLAUDE.md). Cada cambio pasa por PR y revisión humana.

## Stack

| Área | Herramientas |
| --- | --- |
| Frontend | Next.js 16 (App Router, Server Actions, Cache Components) · React 19 · TypeScript estricto · Tailwind CSS v4 · shadcn/ui · Lucide |
| Formularios | React Hook Form · Zod (la misma validación en cliente y servidor) |
| Backend y datos | Supabase: Postgres, Auth y Row Level Security, en la UE |
| Idiomas | next-intl (`/es`, `/en`) |
| PWA | Serwist |
| Tests | Vitest · Testing Library · Playwright + axe · pgTAP |
| Calidad | ESLint · Prettier · Husky · lint-staged · commitlint · gitleaks · Dependabot |
| CI/CD y observabilidad | GitHub Actions · Netlify · release-please · Sentry |

## Cómo ejecutarlo en local

Requisitos: [Node.js](https://nodejs.org/) 24, [pnpm](https://pnpm.io/) 12 (la versión exacta está en `packageManager` de `package.json`) y [Docker Desktop](https://docs.docker.com/desktop/) o una alternativa compatible. No hace falta cuenta en Supabase: la CLI se instala con `pnpm install` y todo corre en Docker.

```bash
git clone https://github.com/jesustorres38/ivan.git
cd ivan
pnpm install
pnpm supabase start          # Postgres, Auth y API en Docker, con migraciones y datos de prueba
cp .env.example .env.local   # rellena las variables con los valores de `pnpm supabase status`
pnpm dev                     # http://localhost:3000
```

Cuentas de prueba (datos ficticios, solo en local), todas con la contraseña `ivanbcn-local-1234`:

| Email | Rol |
| --- | --- |
| `marta@ivanbcn.test` | Entrenadora con 4 clientes en todos los estados |
| `lucia@ivanbcn.test` | Clienta de Marta, con historial y notas |
| `admin@ivanbcn.test` | Administrador |

Para pasar las mismas comprobaciones que CI:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test   # formato, lint, tipos y unitarios
pnpm supabase test db                                           # RLS y esquema (pgTAP)
pnpm exec playwright install chromium && pnpm test:e2e          # E2E en un móvil emulado
```

Todo lo demás está en la **[guía de desarrollo](docs/desarrollo.md)**: scripts, Supabase en local, tests, CI, versiones, entornos y secretos, Sentry, idiomas, PWA, sesión y privacidad.

## Documentación

| Documento | Contenido |
| --- | --- |
| [`docs/desarrollo.md`](docs/desarrollo.md) | Guía de desarrollo y operación |
| [`docs/plan.md`](docs/plan.md) | Plan: alcance, stack, autenticación, modelo de datos, RLS, testing, CI/CD, riesgos |
| [`docs/adr/`](docs/adr/README.md) | Decisiones de arquitectura |
| [`docs/backlog.md`](docs/backlog.md) | Backlog por fases y épicas, con criterios de aceptación |
| [`docs/design-brief.md`](docs/design-brief.md), [`docs/design-system.md`](docs/design-system.md) y [`docs/designs/`](docs/designs/README.md) | Brief para el diseñador, design system y pantallas |
| [`docs/backups.md`](docs/backups.md) | Copias de seguridad y cómo restaurarlas |
| [`SECURITY.md`](SECURITY.md) | Cómo avisar de una vulnerabilidad en privado |
| [`CLAUDE.md`](CLAUDE.md) | Cómo se trabaja en el repo (también para Claude Code) |

## Licencia

[MIT](LICENSE)
