# Plan de desarrollo: app para entrenadores de boxeo

> Exportado del documento de planificación el 2026-11-27. Las decisiones que cambien después se registran como ADR en `docs/adr/`.

## Resumen y objetivos

Construimos una PWA multi-entrenador donde el entrenador registra sesiones y notas de sus clientes en menos de 30 segundos desde el móvil, y el cliente consulta su historial en modo solo lectura. Acceso con email y contraseña; invitaciones mediante enlaces compartidos por WhatsApp.

El proyecto tiene dos objetivos a la vez:

- **Producto real:** que el entrenador de boxeo lo use a diario entre clase y clase.
- **Portafolio:** demostrar el ciclo completo de desarrollo profesional: requisitos, diseño, arquitectura, seguridad, testing, CI/CD, despliegue, observabilidad y documentación.

Restricciones: presupuesto de 50 €, sin fecha límite, idiomas inglés y español ampliables, sin fotos ni notificaciones en el MVP.

## Alcance del MVP

El MVP cubre tres roles: entrenador, cliente y un administrador (el desarrollador) que da de alta a los entrenadores.

### Entrenador

- Iniciar sesión con email y contraseña; sesión abierta durante semanas.
- Lista de clientes con buscador, filtro activos/archivados y fecha de la última sesión.
- Crear, editar y archivar clientes. Datos: nombre, email (opcional), fecha de alta, nivel (principiante, intermedio, avanzado), objetivo general y estado.
- Invitar a un cliente en cualquier momento, o generarle un enlace para restablecer la contraseña, y compartirlo por WhatsApp. Al aceptar, ve todo su historial anterior.
- Registrar sesión: fecha, duración, tipo (técnica, sparring, físico, saco/manoplas, otra), intensidad 1–10 (opcional), objetivo, qué mejorar y qué se hace bien.
- Añadir una nota a la sesión o una nota general del cliente.
- Editar y borrar sus sesiones y notas.
- Elegir idioma (ES/EN) y cerrar sesión.

### Cliente

- Acceder solo por invitación.
- Ver su historial de sesiones con todos los campos, sus notas y su perfil. Solo lectura.
- Elegir idioma y cerrar sesión.

### Fuera del MVP

- Modo sin conexión con cola de sincronización (candidato fuerte para v1.1).
- Gráficas de progreso, estadísticas y exportar a PDF.
- Notificaciones, chat, fotos, medidas corporales y pagos.
- Registro público de entrenadores y planes de suscripción.
- Que el cliente escriba o registre datos.

## Stack tecnológico y costes

Stack: Next.js + TypeScript + Supabase. Es de lo más demandado ahora mismo y todo cabe en planes gratuitos, así que el MVP cuesta 0 €.

| Capa | Elección | Por qué |
| --- | --- | --- |
| Lenguaje | TypeScript (modo estricto) | Estándar del mercado; tipos compartidos entre front y base de datos |
| Framework | Next.js (App Router, Server Components, Server Actions) | Full-stack en un solo repo, muy pedido en ofertas |
| UI | Tailwind CSS + shadcn/ui | Rápido de construir, accesible y fácil de adaptar a los diseños |
| Formularios | React Hook Form + Zod | Validación compartida cliente/servidor |
| Base de datos y auth | Supabase (Postgres, Auth con email y contraseña, Row Level Security) | Seguridad por filas para multi-entrenador sin escribir un backend aparte |
| Emails | Ninguno en el MVP | Invitación y recuperación por enlace compartido; Resend cuando haya dominio propio |
| Idiomas | next-intl | Rutas /es y /en, archivos JSON por idioma; añadir uno nuevo es añadir un archivo |
| PWA | Manifest + service worker con Serwist | Instalable en el móvil, carga rápida |
| Testing | Vitest, Testing Library, Playwright, pgTAP | Unitarios, componentes, end-to-end y políticas de seguridad en la base de datos |
| Calidad | ESLint, Prettier, Husky + lint-staged, Conventional Commits | Consistencia y changelog automático |
| CI/CD | GitHub Actions | Gratis en repos públicos |
| Errores | Sentry (plan gratuito) | Ver fallos reales en producción |

### Costes estimados

| Concepto | Coste |
| --- | --- |
| Dominio propio (no hace falta en el MVP) | 0 € ahora; ~10–15 €/año si se compra |
| Supabase Free | 0 € |
| Emails | 0 € |
| GitHub, Sentry Free | 0 € |
| Hosting | 0 € (Netlify Free) |

### Avisos sobre los planes gratuitos

- **Netlify Free permite proyectos comerciales** ([anuncio del plan](https://www.netlify.com/blog/introducing-netlify-free-plan/)). La cuenta está en el plan Free Legacy, que no usa créditos: 300 minutos de build al mes para previews y producción. Producción se despliega solo al publicar una versión ([ADR-006](adr/006-produccion-al-publicar-version.md), que sustituye al [ADR-004](adr/004-produccion-en-cada-merge.md)); hay que vigilar el consumo de minutos.
- **Sin dominio propio no se pueden enviar emails a usuarios.** Resend solo envía a la dirección de la cuenta hasta verificar un dominio ([Resend](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)) y Supabase exige [SMTP propio](https://supabase.com/docs/guides/auth/auth-smtp). Por eso el MVP no envía ningún email.
- **Supabase Free pausa proyectos inactivos durante 7 días** y no permite descargar copias de seguridad ([precios](https://supabase.com/pricing), [checklist de producción](https://supabase.com/docs/guides/deployment/going-into-prod)). Con uso semanal no se pausará; aun así, añadimos un backup diario con pg_dump desde GitHub Actions (sustituido por una copia manual mensual en el [ADR-008](adr/008-copia-manual-mensual.md)).

## Autenticación, invitaciones y sesiones

Los usuarios entran con email y contraseña, y la app no envía ningún email: las invitaciones y la recuperación de contraseña son enlaces que el entrenador comparte por WhatsApp. Así no hace falta dominio propio y no hay que abrir enlaces del correo en el iPhone.

### Inicio de sesión

1. Formulario de email y contraseña preparado para gestores de contraseñas y Face ID (atributos `autocomplete` correctos).
2. Supabase Auth valida y la sesión se guarda en cookies httpOnly con `@supabase/ssr`.
3. Mensaje de error genérico ("Email o contraseña incorrectos") para no revelar qué cuentas existen.
4. Registro público y confirmación de email desactivados en Supabase: las cuentas solo se crean por invitación o por el administrador.

### Contraseñas

- Mínimo 12 caracteres, validado en el formulario y en Supabase. El plan gratuito no incluye la protección contra contraseñas filtradas, por eso se exige longitud.
- Límite de intentos de inicio de sesión ajustado en Supabase.
- Cambiar la contraseña desde Ajustes, pidiendo la actual.

### Sesiones largas y seguras

- Token de acceso corto (1 hora) y token de refresco de larga duración con rotación y detección de reutilización.
- El middleware de Next.js refresca la sesión en cada visita: mientras se use la app de vez en cuando, no hay que volver a escribir la contraseña.
- Botón "Cerrar sesión en todos los dispositivos" por si se pierde el móvil.

### Enlaces de acceso propios

Invitaciones y recuperaciones usan un enlace propio de un solo uso: un token aleatorio del que solo se guarda el hash, con caducidad y estado. El servidor lo valida y crea el usuario o cambia la contraseña con la API de administración de Supabase.

| Enlace | Lo genera | Caduca | Qué hace el usuario |
| --- | --- | --- | --- |
| Invitación de cliente | Entrenador | 7 días | Elige su contraseña y queda vinculado a su perfil con todo el historial anterior |
| Alta de entrenador | Administrador | 7 días | Elige su contraseña |
| Recuperación de cliente | Entrenador | 24 horas | Elige una contraseña nueva; se cierran sus otras sesiones |
| Recuperación de entrenador | Administrador | 24 horas | Igual que la anterior |

La app muestra cada enlace con los botones "Copiar" y "Compartir por WhatsApp", y el entrenador puede regenerarlo, revocarlo y ver su estado (pendiente, usado, caducado). En el login, "¿Has olvidado tu contraseña?" indica que hay que pedir un enlace al entrenador.

### Mensajes para compartir enlaces

El botón de WhatsApp abre el chat con el mensaje ya escrito. `{nombre}`, `{enlace}` y la app se rellenan solos.

La **invitación** va en español y en inglés en el mismo mensaje: hasta que el cliente tiene cuenta no sabemos su idioma (`clients` no lo guarda). Primero la línea en español, debajo la inglesa y al final el enlace, una sola vez:

```text
Hola {nombre}, aquí tienes tu enlace para acceder a ivanbcn y ver tus entrenamientos (caduca en 7 días):
Hi {nombre}, here is your link to access ivanbcn and see your training sessions (expires in 7 days):
{enlace}
```

La **recuperación** es para alguien que ya tiene cuenta, así que va en su idioma:

| Mensaje | Español | English |
| --- | --- | --- |
| Recuperación | Hola {nombre}, aquí tienes tu enlace para crear una nueva contraseña en ivanbcn: {enlace} (caduca en 24 horas) | Hi {nombre}, here is your link to set a new password on ivanbcn: {enlace} (expires in 24 hours) |

### Más adelante, con dominio propio

Se podrá añadir la recuperación por email o el enlace mágico sobre las mismas cuentas, sin rehacer nada.

## Modelo de datos y seguridad

Cinco tablas en Postgres. Cada fila de cliente, sesión y nota lleva `trainer_id`, y Row Level Security garantiza en la propia base de datos que un entrenador nunca ve datos de otro.

| Tabla | Campos principales | Notas |
| --- | --- | --- |
| `profiles` | id (= auth.users.id), role (`admin`, `trainer`, `client`), display_name, locale | Uno por usuario con acceso |
| `clients` | id, trainer_id, user_id (nullable), name, email (nullable), level, goal, start_date, status (`active`, `archived`), timestamps | `user_id` vacío = cliente sin acceso a la app |
| `training_sessions` | id, client_id, trainer_id, date, duration_min, type, intensity (1–10, nullable), objective, to_improve, went_well, timestamps | `type`: `technique`, `sparring`, `physical`, `bag_mitts`, `other` |
| `notes` | id, client_id, trainer_id, session_id (nullable), body, timestamps | `session_id` vacío = nota general del cliente |
| `invitations` | id, client_id, user_id, type (`invite`, `recovery`), email, token_hash, status, expires_at, used_at | Enlaces de invitación y de recuperación; uno activo por tipo y usuario |

Los valores de `type`, `level` y `status` se guardan como códigos en inglés y se traducen en la interfaz; así añadir un idioma no toca la base de datos.

### Reglas de acceso (RLS)

| Quién | clients | training_sessions y notes | invitations |
| --- | --- | --- | --- |
| Entrenador | Leer y escribir los suyos | Leer y escribir los de sus clientes | Crear, reenviar y revocar las de sus clientes |
| Cliente | Leer solo su propio perfil | Leer solo los suyos | Sin acceso; la aceptación pasa por una función segura |
| Admin | Gestionar entrenadores | Sin acceso a datos de entrenamiento | Sin acceso |

Además, en todas las tablas, nada se lee ni se escribe con el token de una sesión que ya se ha cerrado ("cerrar sesión en todos los dispositivos"), aunque el token aún no haya caducado ([ADR-005](adr/005-rls-solo-con-sesion-abierta.md)).

### Buenas prácticas que entran desde el día uno

- Todo cambio de esquema es una migración SQL versionada en el repo (Supabase CLI), nunca un cambio a mano en el panel.
- Tipos de TypeScript generados desde el esquema en cada migración.
- Índices en `trainer_id`, `client_id` y `(client_id, date desc)` para que la lista y el historial carguen al instante.
- La clave `service_role` solo vive en el servidor y en secretos de CI; nunca llega al navegador.
- Datos de prueba (seed) con dos entrenadores y varios clientes para probar el aislamiento.

Además, la fecha de la sesión se guarda como `date` (sin hora) para evitar desfases de zona horaria, y el cliente o el entrenador pueden pedir que se borre su cuenta y sus datos (RGPD).

## Pantallas

13 pantallas, diseñadas mobile-first (390 px de ancho) y con una versión de escritorio solo para la lista y el detalle del cliente. Detalle completo en [`design-brief.md`](design-brief.md).

| # | Pantalla | Rol | Contenido clave |
| --- | --- | --- | --- |
| 1 | Inicio de sesión | Todos | Email, contraseña, "¿Has olvidado tu contraseña?", selector de idioma |
| 2 | Restablecer contraseña | Todos | Nueva contraseña desde el enlace de recuperación |
| 3 | Aceptar invitación | Cliente | Nombre del entrenador, crear contraseña |
| 4 | Lista de clientes | Entrenador | Buscador, filtro activos/archivados, última sesión, botón "+ Sesión" en cada fila |
| 5 | Detalle del cliente | Entrenador | Perfil, pestañas Historial y Notas, estado de la invitación |
| 6 | Nueva / editar sesión | Entrenador | Formulario rápido (ver abajo) |
| 7 | Detalle de sesión | Ambos | Todos los campos y la nota asociada |
| 8 | Nueva / editar nota general | Entrenador | Un campo de texto |
| 9 | Crear / editar cliente | Entrenador | Datos del perfil, archivar |
| 10 | Acceso del cliente | Entrenador | Generar enlace, copiar, compartir por WhatsApp, revocar |
| 11 | Inicio del cliente | Cliente | Últimas notas destacadas e historial |
| 12 | Ajustes | Ambos | Idioma, cambiar contraseña, cerrar sesión en todos los dispositivos |
| 13 | Admin: entrenadores | Admin | Lista, alta y enlaces de acceso de entrenadores |

También: estados vacíos (sin clientes, sin sesiones), de carga y de error, y el aviso "Instalar app".

### Registrar una sesión en menos de 30 segundos

1. Desde la lista, el botón "+ Sesión" de la fila abre el formulario ya con el cliente elegido (1 toque).
2. Fecha = hoy y duración = la última usada con ese cliente, prerellenadas.
3. Duración y tipo con botones grandes (30, 45, 60, 90 min; técnica, sparring, físico, saco/manoplas, otra).
4. Intensidad con un control deslizante opcional.
5. Tres campos de texto cortos con soporte para dictado por voz del teclado del móvil.
6. Interruptor "Añadir nota" que despliega un campo más.
7. Guardar con un botón fijo abajo, al alcance del pulgar; vuelve a la lista con un aviso de confirmación.

El borrador se guarda en el dispositivo mientras se escribe, para no perderlo si la cobertura del gimnasio falla.

## Calidad: testing, CI/CD y operación

Ningún cambio llega a producción sin pasar lint, tipos, tests y una revisión en un pull request.

### Estrategia de testing

| Nivel | Herramienta | Qué se prueba | Ejemplos |
| --- | --- | --- | --- |
| Unitario | Vitest | Lógica pura y esquemas Zod | Validación de sesión, formato de duración, expiración de invitación |
| Componentes | Vitest + Testing Library | Interacción de la UI | Formulario rápido, selector de idioma |
| Base de datos | pgTAP (Supabase CLI) | Políticas RLS y funciones | El entrenador A no ve clientes de B; el cliente no puede escribir |
| End-to-end | Playwright (viewport móvil) | Flujos completos | Login, registrar sesión, invitar y aceptar, restablecer contraseña |
| Accesibilidad | axe dentro de Playwright | Contraste, etiquetas, teclado | Todas las pantallas principales |

En local y en CI los tests corren contra Supabase en Docker (`supabase start`).

### Flujo de trabajo y pipeline

1. Rama por ticket desde `main` y commits con Conventional Commits.
2. Hooks locales: lint y formato de los archivos cambiados.
3. Pull request: GitHub Actions ejecuta lint, comprobación de tipos, tests unitarios y de componentes, tests de RLS y build.
4. Netlify crea un deploy preview por PR (gratis) conectado a Supabase de staging; Playwright corre contra esa preview. _(Hasta v0.3.0: desde el [ADR-007](adr/007-solo-produccion.md) no hay previews ni staging.)_
5. Squash merge a `main`: se aplican las migraciones a staging (hasta v0.3.0) y release-please actualiza un PR de versión con el changelog.
6. Al fusionar el PR de versión: tag `vX.Y.Z`, release de GitHub, migraciones a producción y, si salen bien, la rama `production` avanza hasta el tag; Netlify despliega a ivanbcn.netlify.app ([ADR-006](adr/006-produccion-al-publicar-version.md)).

### Entornos

- **Local:** Supabase en Docker, datos seed.
- **Staging:** segundo proyecto de Supabase Free (el plan permite dos activos) para previews. _Retirado tras la v0.3.0 ([ADR-007](adr/007-solo-produccion.md))._
- **Producción:** proyecto de Supabase en la UE y la app en ivanbcn.netlify.app.

### Operación y extras de portafolio

- Sentry para errores, sin datos personales ([`desarrollo.md`](desarrollo.md#errores-sentry)), y analítica básica respetuosa con la privacidad.
- Backup diario con pg_dump desde GitHub Actions, cifrado con age y guardado 30 días como artifact privado. Desde el [ADR-008](adr/008-copia-manual-mensual.md), copia manual mensual ([`backups.md`](backups.md)).
- Dependabot para actualizar dependencias.
- README con capturas, diagrama de arquitectura y decisiones técnicas documentadas (ADR).
- Política de privacidad y aviso legal sencillos (RGPD): datos mínimos y derecho a borrar la cuenta (el entrenador borra a sus clientes y el admin a los entrenadores; [`desarrollo.md`](desarrollo.md#privacidad-y-borrado-de-cuentas)). Exportar los datos se atiende a mano, por email, hasta después de la v1.0.

## Fases y hitos

Siete fases hasta la v1.0, cada una cerrada con algo que funciona y se puede enseñar.

| Fase | Contenido |
| --- | --- |
| 0 · Fundamentos | Repo, Next.js + TypeScript, lint, Supabase local, CI mínima, tablero de tareas |
| 1 · Diseño | Design system, wireframes y las 13 pantallas; en paralelo con la fase 2 |
| 2 · Auth y base de datos | Esquema, migraciones, RLS con tests pgTAP, login con contraseña, roles |
| 3 · Núcleo del entrenador | Clientes, registro rápido de sesiones, notas e historial |
| 4 · Área del cliente | Invitaciones, aceptación, historial y notas en solo lectura |
| 5 · Idiomas, PWA y accesibilidad | next-intl ES/EN, app instalable, auditoría axe, tests E2E completos |
| 6 · Producción y beta | Producción en Netlify, Sentry, backups; el entrenador la usa en clases reales |
| **v1.0** | Lista cuando el entrenador la use 2 semanas sin bloqueos |
| Después: v1.1 | Modo sin conexión, gráficas de progreso, exportar a PDF |

### Cómo cerrar cada fase

- Tareas en GitHub Projects, una issue por tarea y un PR por issue.
- CI en verde y tests nuevos para lo construido.
- Una decisión técnica importante documentada como ADR.
- Demo corta (GIF o vídeo) para el README y el portafolio.

## Cómo trabajamos: metodología y GitHub

Todo el proyecto se gestiona en GitHub: tareas, progreso, revisión, CI/CD y versiones. Kanban con iteraciones de 2 semanas.

### Estructura en GitHub

| Pieza | Para qué | Cómo la usamos |
| --- | --- | --- |
| Milestones | Fases | Uno por fase (Fase 0 a Fase 6) y su porcentaje completado |
| Issues | Tickets | Una por tarea de 1–2 días como máximo; etiquetas `type: feature` / `type: task` |
| Sub-issues | Épicas | Una issue padre (`epic`) por funcionalidad con sus tareas hijas |
| Labels | Filtrar | Área (`auth`, `db`, `ui`, `i18n`, `pwa`, `ci`, `docs`), prioridad (`p1`, `p2`, `p3`), talla (`size: S/M/L`) |
| Projects | Ver el progreso | Tablero Backlog → Listo → En curso → En revisión → Hecho; vista de roadmap por milestone y campo Iteración |
| Plantillas | Calidad de los tickets | Formularios de feature y bug con criterios de aceptación; plantilla de PR con checklist |
| Rulesets en `main` | Proteger la rama | PR obligatorio, CI en verde, squash merge, sin push directo |
| Environments | Despliegues | `staging` y `production`, cada uno con sus secretos (desde el ADR-007, solo `production`) |
| Releases | Versiones | release-please crea tag y changelog y dispara el despliegue a producción |

### Ciclo de un ticket

1. **Refinar:** la issue tiene descripción, criterios de aceptación y talla (S, M, L). Sin eso no pasa a "Listo".
2. **Empezar:** asignarse la issue, moverla a "En curso" y crear la rama, p. ej. `feat/12-formulario-sesion`.
3. **Construir:** commits pequeños con Conventional Commits.
4. **Abrir PR** con "Closes #12": CI y deploy preview de Netlify automáticos.
5. **Revisar** con la checklist del PR y hacer squash merge. La issue se cierra y la tarjeta pasa sola a "Hecho".

### Definition of Done

- Criterios de aceptación cumplidos y probados en un móvil real.
- Tests nuevos para lo construido y CI en verde.
- Textos en ES y EN, sin cadenas fijas en el código.
- Accesible: etiquetas, contraste y uso con teclado.
- README o ADR actualizado si cambia algo importante.

### Rutina de cada iteración

- **Inicio:** elegir del backlog los tickets que caben en 2 semanas.
- **Cierre:** demo al entrenador, retro breve anotada en una issue y ajuste del backlog con lo aprendido.

### Mientras el repo sea privado

- En el plan gratuito de GitHub, las reglas de protección de ramas solo se aplican en repos públicos. Hasta entonces, la disciplina de PR es manual.
- GitHub Actions tiene un cupo mensual de minutos en repos privados; en públicos es gratis.
- El repo se hará público más adelante, con `.gitignore`, variables de entorno y escaneo de secretos ya configurados.

## Decisiones y riesgos

### Decidido

| Tema | Decisión |
| --- | --- |
| Hosting | Netlify Free, en ivanbcn.netlify.app |
| Diseño | Figma, con design system propio (colores, tipografía, espaciado) en la fase 1; modo claro en el MVP |
| Modo sin conexión | Después de la v1.0 |
| Repositorio | Privado ahora, público más adelante |
| Gestión del proyecto | GitHub Projects, milestones e issues |
| Notas | Notas por sesión y notas generales del cliente |
| Edición | El entrenador puede editar y borrar sus sesiones y notas |
| Alta de entrenadores | Solo por el administrador en el MVP |
| Inicio de sesión | Email y contraseña; invitación y recuperación por enlace compartido por WhatsApp; sin dominio ni emails en el MVP |
| Región de Supabase | UE (Fráncfort), por RGPD |
| Mensajes de WhatsApp | Ver "Mensajes para compartir enlaces" |

El backlog está en [`backlog.md`](backlog.md) y como issues en GitHub.

### Riesgos y mitigación

| Riesgo | Mitigación |
| --- | --- |
| Contraseñas débiles o ataques de fuerza bruta | Mínimo 12 caracteres, límite de intentos y errores genéricos |
| Peculiaridades de PWA en iPhone | Probar pronto la instalación y el login en un iPhone real |
| Fuga de datos entre entrenadores | RLS en todas las tablas y tests pgTAP obligatorios en CI |
| Cobertura mala en el gimnasio | Borrador local del formulario; offline completo en v1.1 |
| Proyecto pausado o pérdida de datos | Uso semanal y copia mensual cifrada (backup diario hasta el ADR-008) |
| Alcance que crece sin fin | MVP cerrado; ideas nuevas al backlog para después de la v1.0 |
