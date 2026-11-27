# ivanbcn

PWA para entrenadores personales de boxeo: el entrenador registra las sesiones y notas de sus clientes desde el móvil en menos de 30 segundos, y cada cliente consulta su historial.

> **Estado:** fase 0 (fundamentos). El código de la aplicación llega con [F0-04](https://github.com/jesustorres38/ivan/issues/6); hasta entonces el repo contiene la documentación del proyecto.

## Objetivo

- **Entrenador:** gestiona sus clientes y registra sesiones y notas entre una clase y la siguiente.
- **Cliente:** entra por invitación y consulta su historial y las notas del entrenador en solo lectura.
- **Administrador:** da de alta a los entrenadores.

Es a la vez un producto real para un entrenador y un proyecto de portafolio que muestra el ciclo completo de desarrollo: diseño, arquitectura, seguridad, testing, CI/CD, observabilidad y documentación. Presupuesto del MVP: 0 € (todo en planes gratuitos).

Producción: <https://ivanbcn.netlify.app>

## Stack

| Área | Herramientas |
| --- | --- |
| Frontend | Next.js (App Router) · TypeScript estricto · Tailwind CSS · shadcn/ui · Lucide |
| Formularios | React Hook Form · Zod |
| Backend y datos | Supabase (Postgres, Auth, Row Level Security) en la UE |
| Idiomas | next-intl (`/es`, `/en`) |
| PWA | Serwist |
| Tests | Vitest · Testing Library · Playwright + axe · pgTAP |
| Calidad | ESLint · Prettier · Husky · lint-staged · commitlint |
| CI/CD y observabilidad | GitHub Actions · Netlify · release-please · Sentry |

Las razones de cada elección están en [`docs/plan.md`](docs/plan.md) y, a partir de F0-03, en los ADR de [`docs/adr/`](docs/adr/).

## Cómo arrancar

### Requisitos

- [Node.js](https://nodejs.org/) 24 LTS y npm
- [Docker](https://www.docker.com/) (para Supabase en local)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- [GitHub CLI](https://cli.github.com/) (`gh`), opcional, para trabajar con las issues

### Pasos

```bash
git clone https://github.com/jesustorres38/ivan.git
cd ivan
npm install
cp .env.example .env.local   # rellena las variables con los valores de `supabase start`
supabase start               # base de datos local con migraciones y seed
npm run dev                  # http://localhost:3000
```

Los pasos se irán completando a medida que se cierren los tickets de la fase 0 (Next.js en F0-04, tests en F0-06, Supabase local en F0-07).

### Secretos

Ningún secreto se versiona: los archivos `.env*` están en `.gitignore` (salvo `.env.example`, que solo lleva nombres de variables). Las claves de staging y producción viven en GitHub Environments y en Netlify. La clave `service_role` de Supabase solo se usa en el servidor.

## Documentación

- **Plan:** [`docs/plan.md`](docs/plan.md)
- **Backlog:** [`docs/backlog.md`](docs/backlog.md) y [issues](https://github.com/jesustorres38/ivan/issues)
- **Brief de diseño:** [`docs/design-brief.md`](docs/design-brief.md)
- **Guía para trabajar en el repo (también para Claude Code):** [`CLAUDE.md`](CLAUDE.md)

## Licencia

[MIT](LICENSE)
