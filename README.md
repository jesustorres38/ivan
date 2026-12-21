# ivanbcn

PWA para entrenadores personales de boxeo: el entrenador registra las sesiones y notas de sus clientes desde el móvil en menos de 30 segundos, y cada cliente consulta su historial.

> **Estado:** fase 0 (fundamentos). La app arranca en local con una página provisional; las funcionalidades llegan en las fases siguientes.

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

- [Node.js](https://nodejs.org/) 24 LTS
- [pnpm](https://pnpm.io/) 12 (`npm install -g pnpm`); la versión exacta está en `packageManager` de `package.json`
- [Docker Desktop](https://docs.docker.com/desktop/) u otra herramienta compatible con Docker (para Supabase en local). La CLI de Supabase se instala con `pnpm install`
- [GitHub CLI](https://cli.github.com/) (`gh`), opcional, para trabajar con las issues

### Pasos

```bash
git clone https://github.com/jesustorres38/ivan.git
cd ivan
pnpm install
pnpm supabase start          # base de datos local con migraciones y seed (con Docker abierto)
cp .env.example .env.local   # rellena las variables con los valores de `pnpm supabase status`
pnpm dev                     # http://localhost:3000
```

Sin `.env.local` la app no arranca: el proxy necesita `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en cada petición.

### Scripts

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo en <http://localhost:3000> |
| `pnpm build` | Build de producción |
| `pnpm start` | Sirve el build de producción |
| `pnpm lint` | ESLint (los avisos también fallan) |
| `pnpm format` | Formatea el código con Prettier |
| `pnpm format:check` | Comprueba el formato sin cambiar archivos |
| `pnpm typecheck` | Genera los tipos de rutas de Next.js y comprueba TypeScript |
| `pnpm test` | Tests unitarios y de componentes |
| `pnpm test:watch` | Los mismos tests, que se repiten al guardar cambios |
| `pnpm test:e2e` | Tests E2E en un móvil emulado |

### Supabase en local

No hace falta una cuenta ni un proyecto en Supabase: todo se ejecuta en Docker. Con Docker abierto:

| Comando | Qué hace |
| --- | --- |
| `pnpm supabase start` | Arranca Supabase y muestra las URL y las claves locales. La primera vez descarga las imágenes de Docker y tarda más |
| `pnpm supabase status` | Vuelve a mostrar las URL y las claves locales |
| `pnpm supabase stop` | Para Supabase y conserva los datos |
| `pnpm supabase migration new <nombre>` | Crea una migración vacía en `supabase/migrations/` |
| `pnpm supabase db reset` | **Borra los datos locales**, aplica todas las migraciones y carga `supabase/seed.sql` |
| `pnpm supabase test db` | Ejecuta los tests de base de datos (pgTAP) de `supabase/tests/database/` |
| `pnpm supabase db lint` | Revisa el esquema en busca de errores |
| `pnpm db:types` | Regenera los tipos de TypeScript del esquema (`src/lib/supabase/database.types.ts`). **Ejecútalo después de cada migración y commitea el resultado**: CI falla si no están al día |

Con Supabase en marcha, Studio (el panel de la base de datos) está en <http://127.0.0.1:54323>. Úsalo para consultar datos: los cambios de esquema se hacen siempre con una migración.

- **`supabase/config.jsonc`:** configuración local. Realtime, Storage, Edge Functions, Analytics y el servidor de email de pruebas están desactivados para ahorrar memoria, porque el MVP no los usa.
- **`supabase/migrations/`:** cambios de esquema en SQL, que se aplican por orden de fecha.
- **`supabase/seed.sql`:** datos de prueba ficticios (nunca reales): un admin, 2 entrenadores y 6 clientes con sesiones, notas e invitaciones en todos los estados. Los detalles están en la cabecera del archivo.

Cuentas del seed, todas con la contraseña `ivanbcn-local-1234` (solo existe en local):

| Email | Rol | Para probar |
| --- | --- | --- |
| `admin@ivanbcn.test` | Admin | Administración de entrenadores |
| `marta@ivanbcn.test` | Entrenadora | 4 clientes: con acceso, con invitación pendiente, con invitación caducada y archivado |
| `leo@ivanbcn.test` | Entrenador | 2 clientes, para comprobar que no ve los de Marta |
| `lucia@ivanbcn.test` | Clienta de Marta | Área del cliente en español |
| `sara@ivanbcn.test` | Clienta de Leo | Área del cliente en inglés |
- **`supabase/tests/database/`:** tests pgTAP. `schema` comprueba tablas, restricciones e índices; `rls`, lo que puede hacer cada rol; `isolation`, que ningún entrenador toca datos de otro y que el cliente solo lee lo suyo. CI los ejecuta en cada PR contra una base de datos creada desde cero con las migraciones.

Todas las tablas tienen RLS activado. Cada migración concede de forma explícita los permisos (`GRANT`) que necesita la API, columna a columna en las escrituras, y las políticas deciden qué filas ve cada rol. Las reglas están en `supabase/migrations/*_rls_policies.sql` y se prueban en `rls.test.sql` e `isolation.test.sql`. **Si cambias una política o un permiso, añade el test que lo cubre.**

> **Seguridad:** Supabase en local usa una contraseña conocida y sus puertos pueden quedar accesibles para otros dispositivos de la misma red. Usa solo datos ficticios y ejecuta `pnpm supabase stop` antes de conectarte a una wifi pública.

### Tests

- **Unitarios y de componentes** (Vitest y Testing Library): en `src/`, junto al código que prueban, con nombre `*.test.ts` o `*.test.tsx`.
- **E2E** (Playwright): en `e2e/`, con nombre `*.spec.ts`. Se ejecutan en Chromium con la pantalla de un móvil (Pixel 7). `pnpm test:e2e` compila la app y la sirve en el puerto 3100, así que no hace falta tener `pnpm dev` en marcha.
- Los E2E entran con las cuentas del seed y borran al terminar lo que crean (`e2e/auth-flow.spec.ts`, por ejemplo, da de alta un entrenador de prueba). Necesitan Supabase local en marcha (`pnpm supabase start`) y sus claves en `.env.local` (ver [`.env.example`](.env.example)).
- `e2e/trainer-journey.spec.ts` recorre de principio a fin el flujo principal del entrenador: crear un cliente, registrarle una sesión con nota desde la lista y verla en su historial, en Notas y en el detalle de la sesión.
- **Base de datos** (pgTAP): en `supabase/tests/database/`, con nombre `*.test.sql`. Se ejecutan con `pnpm supabase test db` (ver [Supabase en local](#supabase-en-local)).

Vitest no admite Server Components `async`: se prueban con E2E.

Antes de ejecutar los E2E por primera vez, y cada vez que se actualice Playwright, instala el navegador:

```bash
pnpm exec playwright install chromium
```

Para ver el último informe de los E2E: `pnpm exec playwright show-report`.

### CI

En cada PR, GitHub Actions ejecuta [`.github/workflows/ci.yml`](.github/workflows/ci.yml) con Node 24. Si falla algún paso, su check aparece en rojo:

- **Lint, tipos y tests:** formato, ESLint, TypeScript y tests unitarios y de componentes. Si falla uno, los demás se ejecutan igualmente para ver todos los errores a la vez.
- **Build y E2E:** arranca Supabase local (solo base de datos, Auth y API) con las migraciones y el seed, y ejecuta el build de producción y los tests E2E sobre ese build. Si fallan los E2E, el informe de Playwright se guarda 7 días y se puede descargar desde la ejecución, en **Artifacts**.
- **Escaneo de secretos:** [gitleaks](https://github.com/gitleaks/gitleaks) revisa todo el historial de Git. Si encuentra una clave, el check falla y muestra el archivo y el commit (con el valor oculto).

[Dependabot](.github/dependabot.yml) abre los lunes PRs con las actualizaciones de dependencias y de acciones. Agrupa las versiones menores y los parches, y espera 7 días desde que sale una versión antes de proponerla.

Para repetir las comprobaciones en local: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e`.

### Versiones

Producción solo se despliega al publicar una versión ([ADR-006](docs/adr/006-produccion-al-publicar-version.md)), con [release-please](https://github.com/googleapis/release-please) ([`.github/workflows/release.yml`](.github/workflows/release.yml)):

1. Cada merge a `main` actualiza el PR **`chore(main): release X.Y.Z`** con el `CHANGELOG.md` (se crea con la primera versión) y la versión de `package.json`. La versión sale de los commits: `feat` sube la menor y `fix` el parche.
2. Para publicar, se fusiona ese PR. Se crean el tag `vX.Y.Z` y la release de GitHub, y la rama **`production`** avanza hasta el tag.
3. Netlify despliega producción desde `production`. Los merges a `main` no la tocan; las deploy previews de los PR siguen igual.

Configuración en Netlify (Project configuration → Build & deploy → Branches and deploy contexts): rama de producción `production`, _Branch deploys_ en _None_ y _Deploy Previews_ activadas. `netlify.toml` evita la preview del PR de versión.

Si `main` exige los checks de CI para fusionar, el PR de versión necesita el secreto `RELEASE_PLEASE_TOKEN` (Settings → Secrets and variables → Actions): un token _fine-grained_ con acceso solo a este repo y permisos _Contents_ y _Pull requests_ de lectura y escritura. Con el token por defecto de Actions, CI no se lanza en ese PR.

Para volver a la versión anterior: en Netlify, _Deploys_ → el deploy de esa versión → _Publish deploy_.

### Hooks de Git

`pnpm install` los activa con Husky:

- **pre-commit:** lint-staged pasa ESLint y Prettier a los archivos del commit. Corrige lo que puede y, si queda algún error o aviso de ESLint, cancela el commit.
- **commit-msg:** commitlint rechaza los mensajes que no siguen [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/) (por ejemplo, `feat: añadir listado de clientes`).

Prettier no formatea los archivos Markdown, para no reescribir las tablas de la documentación.

### Añadir componentes de shadcn/ui

```bash
pnpm dlx shadcn@latest add <componente> # se crean en src/components/ui
```

### Secretos

Ningún secreto se versiona: los archivos `.env*` están en `.gitignore` (salvo `.env.example`, que solo lleva nombres de variables). Las claves de staging y producción viven en GitHub Environments y en Netlify. La clave secreta de Supabase (equivalente a `service_role`) solo se usa en el servidor.

Si se sube una clave por error, borrarla en otro commit no basta, porque sigue en el historial: hay que **revocarla y generar otra** en el servicio que la emitió.

### Entornos

| Entorno | Supabase | App |
| --- | --- | --- |
| Local | Docker (`pnpm supabase start`) | `pnpm dev` |
| Staging | Proyecto `ivanbcn-staging` (Fráncfort, `eu-central-1`) | Deploy previews de Netlify |
| Producción | Proyecto `ivanbcn-prod` (Fráncfort, `eu-central-1`) | <https://ivanbcn.netlify.app> (rama `production`, al publicar una versión: ver [Versiones](#versiones) y [ADR-006](docs/adr/006-produccion-al-publicar-version.md)) |

**Las migraciones se aplican solas** ([`.github/workflows/migrations.yml`](.github/workflows/migrations.yml), F6-02):

- **Staging:** en cada merge a `main`.
- **Producción:** al publicar una versión, antes de mover la rama `production`. Si una migración falla, producción no se despliega: se corrige con una migración nueva (o se arregla el problema) y se relanza el job desde Actions.
- `supabase db push` solo aplica las que faltan en `supabase_migrations.schema_migrations` y nunca carga el seed. El resumen de cada ejecución muestra cuáles eran.
- También se puede lanzar a mano: Actions → **Migraciones** → _Run workflow_ → entorno.

Nada de cambios a mano en el panel ni en el SQL Editor: el siguiente `db push` no sabría que ya están aplicados y fallaría.

**Netlify** (Project configuration → Environment variables), con un valor distinto por contexto de despliegue: el de producción en _Production_ y el de staging en _Deploy Previews_ y _Branch deploys_.

| Variable | Dónde se obtiene | Secreta |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → botón **Connect**, o `https://<Project ID>.supabase.co` | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → **Connect**, o Project Settings → API Keys (`sb_publishable_…`) | No |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret keys (`sb_secret_…`) | Sí |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry → Project Settings → Client Keys (DSN). Solo en _Production_ (y en _Deploy Previews_ si quieres ver también sus errores) | No: va en el JavaScript público |
| `SENTRY_AUTH_TOKEN` | Sentry → Settings → Organization Tokens. Solo para subir los source maps | Sí |
| `SENTRY_ORG` y `SENTRY_PROJECT` | Los _slugs_ de la organización y del proyecto en Sentry | No |

**GitHub Environments** `staging` y `production` (Settings → Environments), para las migraciones automáticas. `production` solo admite despliegues desde `main`.

| Nombre | Tipo | Dónde se obtiene |
| --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Secreto | Supabase → Account → Access Tokens. Uno por entorno (`ivan-ci-staging`, `ivan-ci-production`), con _Resource access_ **Project** limitado a su proyecto y solo lectura: `projects_read`, `database_pooling_config_read` y `branching_production_read` (los que lista `supabase db push --help`). Las migraciones van por Postgres con la contraseña, así que no necesita `database_write`. Caduca: al hacerlo, el job de migraciones falla con un error de autenticación y hay que generar otro |
| `SUPABASE_PROJECT_REF` | Variable (no es secreto: aparece en la URL pública) | Supabase → Project Settings → General (Project ID) |
| `SUPABASE_DB_PASSWORD` | Secreto | La contraseña elegida al crear el proyecto |
| `BACKUP_AGE_RECIPIENT` | Variable, solo en `production` | Clave pública de age (`age1…`) para cifrar la copia diaria. La privada no va en GitHub ([`docs/backups.md`](docs/backups.md)) |

### Errores (Sentry)

Sentry recoge los errores sin capturar del navegador, del servidor (Server Components, Server Actions y rutas) y del proxy. La configuración está en [`src/lib/sentry/options.ts`](src/lib/sentry/options.ts) y la cargan `src/instrumentation.ts` y `src/instrumentation-client.ts`.

- **Sin `NEXT_PUBLIC_SENTRY_DSN` no se envía nada**: así funcionan el desarrollo en local, CI y los E2E.
- **Solo errores**, sin trazas de rendimiento ni Session Replay. Así no se pasa del plan gratuito.
- **Sin datos personales.** `dataCollection` desactiva el usuario, las cookies, las cabeceras, los cuerpos de las peticiones, la query string y las variables locales. Antes de enviar cada evento, [`scrub.ts`](src/lib/sentry/scrub.ts) quita los emails de los mensajes, el token de los enlaces `/access/<token>` y los datos de las migas, salvo las URLs ya limpias. Hay tests en `scrub.test.ts`.
- Cada evento lleva el entorno (el `CONTEXT` de Netlify: `production`, `deploy-preview`…) y la versión (`ivanbcn@<versión de package.json>`). Con `SENTRY_AUTH_TOKEN`, el build sube los source maps a Sentry y no los publica.

Para comprobarlo en un entorno desplegado, entra como admin y abre `/es/admin/sentry-test?q=Lucía`. Esa ruta lanza un error con un email en el mensaje. En Sentry tiene que aparecer como `Error de prueba de Sentry (#81) lanzado por [email]`, con la URL sin `?q=…` y sin usuario.

### Textos e idiomas

- **Ningún texto de la interfaz va escrito en los componentes**: todos están en `messages/es.json` y `messages/en.json` y se usan con next-intl (`useTranslations` en el cliente, `getTranslations` en el servidor).
- El CI falla si falta un texto en algún idioma, en tres capas:
  - **ESLint** (`react/jsx-no-literals`) no deja escribir texto en el JSX; solo se permiten el nombre de la marca y el separador `·`. Los atributos que lee la gente (`aria-label`, `placeholder`...) también se pasan con `t()`.
  - **Tipos**: `src/global.d.ts` declara las claves de `messages/es.json` para next-intl, así que `t("clave.que.no.existe")` no compila.
  - **Test** (`src/lib/i18n-messages.test.ts`): todos los idiomas tienen las mismas claves, ningún texto está vacío, todos son ICU válido y las traducciones usan las mismas variables (`{name}`) y etiquetas (`<time>`) que el español.
- **Fechas**: siempre con el formateador de next-intl (`getFormatter` / `useFormatter`) y uno de los formatos con nombre de `src/i18n/formats.ts` (`day`, `dayNoYear`, `instantDay`, `instantDateTime`); el idioma pone el orden y los nombres ("4 dic 2026" / "Dec 4, 2026"). Los días sin hora (columnas `date`) se pasan con `dateOnly()` y se formatean en UTC para que no cambien de día; los instantes, en la hora del gimnasio (`Europe/Madrid`, también la zona horaria por defecto de next-intl).
- **Valores enumerados** (`type`, `level`, `status`...): se guardan como códigos en inglés y nunca se muestran tal cual. Un test (`src/i18n/enum-labels.test.ts`) comprueba que cada código de los enums de la base de datos tiene texto en todos los idiomas, así que una migración que añade un valor falla hasta traducirlo.
- Para añadir un texto: la clave en `es.json` y en `en.json` (mismo sitio en los dos) y `t("Namespace.clave")` en el componente. Los mensajes de error de servidor y de Zod son códigos (`"notFound"`, `"nameRequired"`) que el componente traduce.
- **El idioma va siempre en la URL**: `/es/...` y `/en/...` (carpeta `src/app/[locale]`, configuración en `src/i18n/routing.ts`). Una URL sin idioma (la raíz, el enlace de una invitación...) redirige al último idioma usado (cookie `NEXT_LOCALE`) o, en la primera visita, al del navegador; si no es español ni inglés, al español.
- **El idioma de cada usuario se guarda en su perfil** (`profiles.locale`), así que se mantiene en todos sus dispositivos. Se fija al activar la cuenta (el de la URL de la invitación), se cambia en Ajustes y manda al iniciar sesión y al abrir la app desde la raíz (`redirectToLocale`). Una recuperación de contraseña no lo cambia.
- Las rutas de la app se escriben sin idioma (`/clients`, en `src/lib/*/routes.ts`) y se enlazan con `Link` de `@/i18n/navigation` y `redirectTo` de `@/i18n/redirect`, que añaden el del usuario. ESLint bloquea `next/link` y el `redirect` de `next/navigation`.
- El proxy (`src/proxy.ts`) resuelve primero el idioma (middleware de next-intl) y después renueva la sesión de Supabase. Las páginas leen el idioma del segmento `[locale]` (`next/root-params`); las Server Actions, de una cabecera que pone el proxy.

### App instalable (PWA)

- **Manifest** en `src/app/manifest.ts` (Next.js lo sirve en `/manifest.webmanifest`). Abre a pantalla completa (`display: standalone`) desde la raíz, que lleva a cada usuario a su idioma. Nombre, colores e iconos en `src/lib/pwa/config.ts` (ver `docs/design-system.md`, "Icono y nombre de la app").
- **iPhone:** Safari no usa los iconos del manifest. El layout añade `apple-touch-icon` y `appleWebApp` (icono de la pantalla de inicio y abrir sin la barra de Safari).
- **Service worker** con Serwist (`@serwist/turbopack`): el código está en `src/sw.ts` y `src/app/serwist/[path]/route.ts` lo compila con esbuild-wasm **al construir la app** y lo sirve en `/serwist/sw.js`. Lo registra `SerwistProvider` en el layout (no en `pnpm dev`).
- **Solo guarda archivos estáticos** (`_next/static` y los iconos de la versión publicada), para que la app abra rápido. **Nunca guarda páginas ni datos**: son privados de cada usuario y el modo sin conexión llega después de la v1.0. Tampoco recarga al volver la conexión, para no perder lo escrito en un formulario.
- **Aviso «Instala ivanbcn en tu móvil»** (`src/components/pwa/install-notice.tsx`) en el inicio del entrenador y del cliente: solo en iPhone y Android, nunca si la app ya está abierta instalada, y hasta que se cierra o se instala (se recuerda en `localStorage` de ese navegador). En Android, si Chrome lo permite (`beforeinstallprompt`), instala con un botón; si no, y en el iPhone, explica los pasos. Ajustes los explica siempre, para los dos móviles.
- El proxy no toca `/serwist/` ni el manifest: no necesitan sesión ni idioma.
- Los e2e bloquean el service worker (`serviceWorkers: "block"` en `playwright.config.ts`) salvo `e2e/pwa.spec.ts`: cada contexto descargaría sus archivos y, con varios workers, satura el servidor local.
- `esbuild` aparece en `pnpm-workspace.yaml` con su script de instalación denegado: el service worker se compila con `esbuild-wasm`.

### Sesión y cliente de Supabase

- **La sesión vive solo en cookies httpOnly.** El JavaScript del navegador no puede leer los tokens, así que no hay cliente de Supabase en el navegador: todo el acceso a datos pasa por Server Components y Server Actions con `createClient` de `src/lib/supabase/server.ts`. ESLint bloquea `createBrowserClient`.
- **El proxy (`src/proxy.ts`, el antiguo middleware de Next.js) renueva la sesión en cada petición.** El token de acceso dura 1 hora. El de refresco rota en cada renovación y la cookie dura 400 días, así que mientras se abra la app de vez en cuando no hay que volver a iniciar sesión.
- **En producción las cookies son `Secure`**: solo viajan por https.
- **Inicio de sesión** en `/login`. Tras entrar, cada rol va a su pantalla de inicio (`src/lib/auth/roles.ts`): admin a `/admin`, entrenador a `/clients` y cliente a `/home`. La raíz `/` hace lo mismo si ya hay sesión, o lleva al login.

### Privacidad y borrado de cuentas

- **Páginas públicas** `/privacy` (política de privacidad) y `/legal` (aviso legal), en ES y EN, enlazadas desde el login y desde Ajustes. El texto está en los mensajes (`Legal.*`) y el titular en [`src/lib/legal.ts`](src/lib/legal.ts). Si cambia algo de lo que cuentan (datos, proveedores, plazos), hay que actualizarlas, junto con la fecha de `Legal.updated`.
- **Borrado (derecho de supresión)**, en [`src/lib/accounts/delete.ts`](src/lib/accounts/delete.ts):
  - El **entrenador** borra a un cliente desde Editar cliente: su ficha, sus sesiones, sus notas, sus enlaces y su cuenta de la app.
  - El **admin** borra a un entrenador desde Administración: su cuenta, sus clientes (con las cuentas de estos), sesiones, notas y enlaces.
  - La base de datos borra en cascada todo menos las cuentas de los clientes. Esas se borran aparte y antes que la ficha, para que un borrado que falle a medias se pueda repetir.
  - Las copias de seguridad guardan los datos borrados hasta 30 días ([`docs/backups.md`](docs/backups.md)). Al restaurar una, hay que volver a borrar las cuentas eliminadas después de esa copia.

### Configuración de Supabase Auth

La configuración de Auth no va en migraciones. En local está en `supabase/config.jsonc` y en staging y producción se ajusta a mano en el panel de Supabase, con los mismos valores. Si cambias uno, cambia los tres entornos.

| Ajuste | Valor | Panel de Supabase | `config.jsonc` |
| --- | --- | --- | --- |
| Registro público | Desactivado | Authentication → Sign In / Providers → _Allow new users to sign up_ | `auth.enable_signup` |
| Inicio de sesión anónimo | Desactivado | Authentication → Sign In / Providers → _Allow anonymous sign-ins_ | `auth.enable_anonymous_sign_ins` |
| Confirmación de email | Desactivada | Authentication → Sign In / Providers → _Confirm email_ | `auth.email.enable_confirmations` |
| Longitud mínima de contraseña | 12 | Authentication → Sign In / Providers → Email → _Minimum password length_ | `auth.minimum_password_length` |
| Requisitos de composición | Ninguno | Authentication → Sign In / Providers → Email → _Password requirements_ | `auth.password_requirements` |
| Pedir la contraseña actual al cambiarla | Activado | Authentication → Sign In / Providers → Email (en GoTrue, `GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD`) | `auth.email.require_current_password` |
| Inicios de sesión por IP | 5 cada 5 minutos | Authentication → Rate Limits → _Sign-ups and sign-ins_ | `auth.rate_limit.sign_in_sign_ups` |

**"Pedir la contraseña actual" es imprescindible:** Cambiar contraseña (Ajustes) envía la actual a Supabase y es Supabase quien la comprueba. Si el ajuste está desactivado, Supabase la ignora y cambia la contraseña sin comprobarla. Para verificarlo en un entorno: en Ajustes → Cambiar contraseña, una contraseña actual incorrecta tiene que dar "La contraseña actual no es correcta". Las altas y las recuperaciones usan la API de administración y no se ven afectadas.

Con el registro desactivado, las cuentas solo se crean desde el servidor con la API de administración (invitaciones y altas del admin). En local, el límite de inicios de sesión no se aplica al login con contraseña: solo se puede comprobar en staging.

## Documentación

- **Plan:** [`docs/plan.md`](docs/plan.md)
- **Backlog:** [`docs/backlog.md`](docs/backlog.md) y [issues](https://github.com/jesustorres38/ivan/issues)
- **Brief de diseño:** [`docs/design-brief.md`](docs/design-brief.md)
- **Design system:** [`docs/design-system.md`](docs/design-system.md) y [`docs/design-tokens.json`](docs/design-tokens.json). En el código, los tokens están en `src/app/globals.css`, tanto con los nombres de shadcn/ui (`bg-primary`, `text-muted-foreground`) como con los del design system (`bg-surface-container-low`, `text-on-surface-variant`, `text-label-lg`…)
- **Pantallas:** [`docs/designs/`](docs/designs/README.md), con una captura y el HTML de Stitch de cada una y la issue que la construye
- **Copias de seguridad y cómo restaurarlas:** [`docs/backups.md`](docs/backups.md)
- **Guía para trabajar en el repo (también para Claude Code):** [`CLAUDE.md`](CLAUDE.md)

## Licencia

[MIT](LICENSE)
