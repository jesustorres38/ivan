# Backlog de tickets

> Generado el 2026-11-27 a partir del backlog aprobado. **La fuente de verdad son las issues de GitHub**; este archivo es una foto inicial para tener contexto sin conexión. Cada fase es un milestone y cada épica una issue padre con sus tickets como sub-issues.

## Convenciones

- **Tipo:** `type: feature` (algo que ve el usuario) o `type: task` (técnico o de proceso).
- **Talla:** `size: S` = hasta medio día, `size: M` = un día, `size: L` = dos días. Si algo pasa de L, se divide.
- **Área:** `auth`, `db`, `ui`, `i18n`, `pwa`, `ci`, `docs`. **Prioridad:** `p1` para todo el MVP; `p3` para después de la v1.0.
- **Criterios de aceptación** y **Definition of Done** van como checklist en cada issue.
- **Orden:** dentro de cada fase, de arriba abajo. La fase 1 (diseño) avanza en paralelo con la fase 2.

## Fase 0 · Fundamentos (11 tickets)

Objetivo: Un repo con herramientas, CI y entornos listos, donde cualquier PR se valida y se despliega en preview.

### Épica: Repositorio y gestión ([#1](https://github.com/jesustorres38/ivan/issues/1))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F0-01 | [#2](https://github.com/jesustorres38/ivan/issues/2) | Crear el repo con README, licencia, `.gitignore` y `.editorconfig` | Task · S | `docs` | README con objetivo, stack y cómo arrancar; licencia MIT; ningún secreto versionado |
| F0-02 | [#3](https://github.com/jesustorres38/ivan/issues/3) | Configurar GitHub Projects, milestones, labels y plantillas | Task · S | `docs` | Tablero de 5 columnas con campo Iteración; 7 milestones; formularios de feature y bug; plantilla de PR con la Definition of Done |
| F0-03 | [#4](https://github.com/jesustorres38/ivan/issues/4) | ADR-001 (stack) y ADR-002 (autenticación con email y contraseña) | Task · S | `docs` | Carpeta `docs/adr` con contexto, decisión y consecuencias de cada una |

### Épica: Proyecto y herramientas ([#5](https://github.com/jesustorres38/ivan/issues/5))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F0-04 | [#6](https://github.com/jesustorres38/ivan/issues/6) | Inicializar Next.js con TypeScript estricto, Tailwind y shadcn/ui | Task · M | `ui` | La app arranca en local; `strict: true`; página de inicio con un componente de shadcn |
| F0-05 | [#7](https://github.com/jesustorres38/ivan/issues/7) | ESLint, Prettier, Husky, lint-staged y commitlint | Task · S | `ci` | Un commit que no sigue Conventional Commits se rechaza; lint y formato en pre-commit |
| F0-06 | [#8](https://github.com/jesustorres38/ivan/issues/8) | Vitest, Testing Library y Playwright con un test de ejemplo | Task · M | `ci` | Los comandos de tests unitarios y E2E pasan en local; Playwright con viewport móvil |
| F0-07 | [#9](https://github.com/jesustorres38/ivan/issues/9) | Supabase local con la CLI: migraciones y seed | Task · S | `db` | `supabase start` levanta la base de datos; carpetas de migraciones y seed; pasos en el README |

### Épica: CI y entornos ([#10](https://github.com/jesustorres38/ivan/issues/10))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F0-08 | [#11](https://github.com/jesustorres38/ivan/issues/11) | Workflow de CI: lint, tipos, tests y build en cada PR | Task · M | `ci` | Cada PR muestra los checks; un fallo deja el PR en rojo |
| F0-09 | [#12](https://github.com/jesustorres38/ivan/issues/12) | Conectar Netlify con deploy previews por PR | Task · S | `ci` | Cada PR tiene URL de preview; un merge a `main` despliega a producción ([ADR-004](adr/004-produccion-en-cada-merge.md)) |
| F0-10 | [#13](https://github.com/jesustorres38/ivan/issues/13) | Proyectos de Supabase staging y producción en la UE y secretos en GitHub Environments | Task · S | `db` `ci` | Dos proyectos en Fráncfort; claves solo en Environments y Netlify, nunca en el código |
| F0-11 | [#14](https://github.com/jesustorres38/ivan/issues/14) | Dependabot y escaneo de secretos | Task · S | `ci` | PRs semanales de dependencias; un secreto de prueba es detectado |

## Fase 1 · Diseño (8 tickets)

Objetivo: Diseños de alta fidelidad en Figma validados por el entrenador y un design system ya trasladado al código.

### Épica: Validación con el entrenador ([#15](https://github.com/jesustorres38/ivan/issues/15))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F1-01 | [#16](https://github.com/jesustorres38/ivan/issues/16) | Wireframes de baja fidelidad de las 13 pantallas | Task · L | `ui` | Todas las pantallas en Figma; recorrido completo del entrenador y del cliente |
| F1-02 | [#17](https://github.com/jesustorres38/ivan/issues/17) | Prototipo clicable de "registrar sesión" probado con el entrenador | Task · S | `ui` | Lo completa en menos de 30 segundos; cambios anotados en la issue |

### Épica: Design system ([#18](https://github.com/jesustorres38/ivan/issues/18))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F1-03 | [#19](https://github.com/jesustorres38/ivan/issues/19) | Tokens: colores, tipografía, espaciado y radios | Task · M | `ui` | Variables en Figma; contraste WCAG AA en texto y botones |
| F1-04 | [#20](https://github.com/jesustorres38/ivan/issues/20) | Componentes base: botón, campo, chips, tarjeta de cliente, aviso | Task · M | `ui` | Componentes con variantes y estados (normal, pulsado, deshabilitado, error) |
| F1-05 | [#21](https://github.com/jesustorres38/ivan/issues/21) | Icono de la app y nombre visible | Task · S | `ui` `pwa` | Icono en 192 y 512 px y versión maskable |

### Épica: Pantallas ([#22](https://github.com/jesustorres38/ivan/issues/22))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F1-06 | [#23](https://github.com/jesustorres38/ivan/issues/23) | Alta fidelidad de las 13 pantallas (móvil; escritorio para lista y detalle) | Task · L | `ui` | Usan solo componentes y tokens del design system; textos en ES |
| F1-07 | [#24](https://github.com/jesustorres38/ivan/issues/24) | Estados vacíos, de carga, de error y aviso "Instalar app" | Task · M | `ui` | Un estado vacío por lista y un patrón de error común |
| F1-08 | [#25](https://github.com/jesustorres38/ivan/issues/25) | Trasladar los tokens al tema de Tailwind y shadcn/ui | Task · M | `ui` | Los componentes de código usan los tokens; depende de F0-04 |

## Fase 2 · Auth y base de datos (14 tickets)

Objetivo: Esquema seguro y probado, y que admin y entrenador puedan entrar con su contraseña.

### Épica: Base de datos ([#26](https://github.com/jesustorres38/ivan/issues/26))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F2-01 | [#27](https://github.com/jesustorres38/ivan/issues/27) | Migración inicial: 5 tablas, enums e índices | Feature · M | `db` | Coincide con el modelo de datos del plan; se aplica limpia en local y staging |
| F2-02 | [#28](https://github.com/jesustorres38/ivan/issues/28) | Políticas RLS para entrenador, cliente y admin | Feature · M | `db` `auth` | RLS activado en todas las tablas; cumple la tabla de reglas de acceso |
| F2-03 | [#29](https://github.com/jesustorres38/ivan/issues/29) | Tests pgTAP de aislamiento | Task · M | `db` | El entrenador A no ve datos de B; el cliente solo lee lo suyo y no puede escribir; corren en CI |
| F2-04 | [#30](https://github.com/jesustorres38/ivan/issues/30) | Seed con 2 entrenadores, 6 clientes y sesiones de ejemplo | Task · S | `db` | Datos variados: clientes con y sin acceso, archivados, con notas |
| F2-05 | [#31](https://github.com/jesustorres38/ivan/issues/31) | Generar tipos de TypeScript desde el esquema | Task · S | `db` `ci` | CI falla si los tipos no están al día con las migraciones |

### Épica: Inicio de sesión ([#32](https://github.com/jesustorres38/ivan/issues/32))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F2-06 | [#33](https://github.com/jesustorres38/ivan/issues/33) | Configurar Supabase Auth | Task · S | `auth` | Registro público y confirmación de email desactivados; mínimo 12 caracteres; límites de intentos ajustados |
| F2-07 | [#34](https://github.com/jesustorres38/ivan/issues/34) | Cliente de Supabase con cookies y middleware que refresca la sesión | Feature · M | `auth` | La sesión sobrevive a cerrar la app durante semanas; tokens solo en cookies httpOnly |
| F2-08 | [#35](https://github.com/jesustorres38/ivan/issues/35) | Pantalla de login con email y contraseña | Feature · M | `auth` `ui` | Error genérico; `autocomplete` correcto; redirige según el rol |
| F2-09 | [#36](https://github.com/jesustorres38/ivan/issues/36) | Protección de rutas por rol | Feature · S | `auth` | Un cliente que entra en una ruta de entrenador es redirigido; test de cada rol |
| F2-10 | [#37](https://github.com/jesustorres38/ivan/issues/37) | Cerrar sesión y cerrar en todos los dispositivos | Feature · S | `auth` | Tras "todos los dispositivos", otra sesión abierta deja de funcionar |

### Épica: Enlaces de acceso ([#38](https://github.com/jesustorres38/ivan/issues/38))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F2-11 | [#39](https://github.com/jesustorres38/ivan/issues/39) | Servicio de enlaces: generar, validar, caducar y revocar | Feature · L | `auth` `db` | Solo se guarda el hash; un solo uso; caducidad por tipo; tests unitarios de cada caso |
| F2-12 | [#40](https://github.com/jesustorres38/ivan/issues/40) | Página "Crear contraseña" desde un enlace | Feature · M | `auth` `ui` | Sirve para alta y recuperación; enlace caducado o usado muestra un mensaje claro |
| F2-13 | [#41](https://github.com/jesustorres38/ivan/issues/41) | Admin: crear entrenador y generar su enlace de alta o recuperación | Feature · M | `auth` | Solo accesible para el rol admin; botones Copiar y WhatsApp |
| F2-14 | [#42](https://github.com/jesustorres38/ivan/issues/42) | E2E: alta de entrenador, login y logout | Task · S | `auth` `ci` | Corre en CI contra Supabase local |

## Fase 3 · Núcleo del entrenador (11 tickets)

Objetivo: El entrenador gestiona clientes y registra sesiones y notas en menos de 30 segundos.

### Épica: Clientes ([#43](https://github.com/jesustorres38/ivan/issues/43))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F3-01 | [#44](https://github.com/jesustorres38/ivan/issues/44) | Lista de clientes con buscador y filtro activos/archivados | Feature · M | `ui` | Muestra la fecha de la última sesión; botón "+ Sesión" en cada fila; estado vacío |
| F3-02 | [#45](https://github.com/jesustorres38/ivan/issues/45) | Crear y editar cliente | Feature · M | `ui` `db` | Validación con Zod en cliente y servidor; email opcional y único por entrenador |
| F3-03 | [#46](https://github.com/jesustorres38/ivan/issues/46) | Archivar y reactivar cliente | Feature · S | `ui` | Un archivado sale de la lista por defecto y conserva su historial |
| F3-04 | [#47](https://github.com/jesustorres38/ivan/issues/47) | Detalle del cliente con pestañas Historial y Notas | Feature · M | `ui` | Perfil arriba; acceso a editar; estado de invitación visible (vacío hasta la fase 4) |

### Épica: Sesiones ([#48](https://github.com/jesustorres38/ivan/issues/48))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F3-05 | [#49](https://github.com/jesustorres38/ivan/issues/49) | Formulario rápido de nueva sesión | Feature · L | `ui` `db` | Fecha de hoy y última duración prerellenadas; botones de duración y tipo; guarda en menos de 30 s en un móvil |
| F3-06 | [#50](https://github.com/jesustorres38/ivan/issues/50) | Borrador local del formulario | Feature · S | `ui` | Lo escrito sobrevive a recargar o perder cobertura; se borra al guardar |
| F3-07 | [#51](https://github.com/jesustorres38/ivan/issues/51) | Historial de sesiones paginado | Feature · S | `ui` | Orden por fecha descendente; carga 20 y "ver más" |
| F3-08 | [#52](https://github.com/jesustorres38/ivan/issues/52) | Detalle, edición y borrado de sesión | Feature · M | `ui` | Confirmación antes de borrar; al borrar se borra también su nota |

### Épica: Notas ([#53](https://github.com/jesustorres38/ivan/issues/53))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F3-09 | [#54](https://github.com/jesustorres38/ivan/issues/54) | Nota asociada a la sesión desde el formulario | Feature · S | `ui` | Interruptor "Añadir nota"; la nota aparece en el detalle de la sesión y en Notas |
| F3-10 | [#55](https://github.com/jesustorres38/ivan/issues/55) | Notas generales: crear, editar y borrar | Feature · M | `ui` `db` | Ordenadas de más nueva a más antigua; confirmación al borrar |
| F3-11 | [#56](https://github.com/jesustorres38/ivan/issues/56) | E2E: crear cliente, registrar sesión con nota y verla en el historial | Task · M | `ci` | Corre en viewport móvil en CI |

## Fase 4 · Área del cliente (7 tickets)

Objetivo: El cliente entra por invitación y consulta su historial y notas en solo lectura.

### Épica: Invitaciones y acceso ([#57](https://github.com/jesustorres38/ivan/issues/57))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F4-01 | [#58](https://github.com/jesustorres38/ivan/issues/58) | Invitar cliente y compartir por WhatsApp | Feature · M | `auth` `ui` | Requiere email; mensaje en el idioma del cliente con nombre y enlace; botones Copiar y WhatsApp |
| F4-02 | [#59](https://github.com/jesustorres38/ivan/issues/59) | Estado de la invitación; regenerar y revocar | Feature · S | `auth` `ui` | Pendiente, usada o caducada; al regenerar, el enlace anterior deja de valer |
| F4-03 | [#60](https://github.com/jesustorres38/ivan/issues/60) | Aceptar invitación: crear contraseña y vincular el perfil | Feature · M | `auth` `db` | El cliente ve todo su historial anterior; el email del enlace y del usuario coinciden |
| F4-04 | [#61](https://github.com/jesustorres38/ivan/issues/61) | Restablecer acceso de un cliente | Feature · S | `auth` `ui` | Enlace de recuperación de 24 horas; al usarlo se cierran sus otras sesiones |

### Épica: Vista del cliente ([#62](https://github.com/jesustorres38/ivan/issues/62))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F4-05 | [#63](https://github.com/jesustorres38/ivan/issues/63) | Inicio del cliente: notas recientes e historial | Feature · M | `ui` | Sin botones de edición; estado vacío si no hay sesiones |
| F4-06 | [#64](https://github.com/jesustorres38/ivan/issues/64) | Detalle de sesión en solo lectura | Feature · S | `ui` | Muestra todos los campos y su nota |
| F4-07 | [#65](https://github.com/jesustorres38/ivan/issues/65) | E2E: invitación, alta y el cliente ve su historial sin poder editar | Task · M | `ci` | Incluye un intento de escritura directa contra la API que falla por RLS |

## Fase 5 · Idiomas, PWA, accesibilidad y ajustes (9 tickets)

Objetivo: App bilingüe, instalable y accesible.

### Épica: Idiomas ([#66](https://github.com/jesustorres38/ivan/issues/66))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F5-01 | [#67](https://github.com/jesustorres38/ivan/issues/67) | next-intl con rutas /es y /en y detección del idioma del navegador | Feature · M | `i18n` | Primera visita en el idioma del navegador; ES por defecto |
| F5-02 | [#68](https://github.com/jesustorres38/ivan/issues/68) | Extraer todos los textos a archivos ES y EN | Task · M | `i18n` | Ninguna cadena fija en componentes; CI falla si falta una clave en algún idioma |
| F5-03 | [#69](https://github.com/jesustorres38/ivan/issues/69) | Fechas, duraciones y valores (tipo, nivel) traducidos | Task · S | `i18n` | Formato de fecha según idioma; los códigos de la base de datos nunca se muestran |

### Épica: Ajustes ([#70](https://github.com/jesustorres38/ivan/issues/70))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F5-04 | [#71](https://github.com/jesustorres38/ivan/issues/71) | Pantalla de Ajustes con selector de idioma guardado en el perfil | Feature · S | `i18n` `ui` | El idioma elegido se mantiene en otros dispositivos |
| F5-05 | [#72](https://github.com/jesustorres38/ivan/issues/72) | Cambiar contraseña | Feature · S | `auth` | Pide la actual; mínimo 12 caracteres |

### Épica: PWA y calidad ([#73](https://github.com/jesustorres38/ivan/issues/73))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F5-06 | [#74](https://github.com/jesustorres38/ivan/issues/74) | Manifest, iconos y service worker con Serwist | Feature · M | `pwa` | Instalable en Android e iPhone; abre a pantalla completa |
| F5-07 | [#75](https://github.com/jesustorres38/ivan/issues/75) | Aviso "Instalar app" con instrucciones para iPhone | Feature · S | `pwa` `ui` | Se muestra una vez; se puede cerrar |
| F5-08 | [#76](https://github.com/jesustorres38/ivan/issues/76) | Auditoría de accesibilidad con axe y correcciones | Task · M | `ui` `ci` | Cero errores graves de axe en las pantallas principales, comprobado en CI |
| F5-09 | [#77](https://github.com/jesustorres38/ivan/issues/77) | Rendimiento en móvil | Task · S | `ui` | Lighthouse móvil ≥ 90 en rendimiento y accesibilidad |

## Fase 6 · Producción y beta (9 tickets)

Objetivo: La app en ivanbcn.netlify.app con despliegue por versiones, copias de seguridad y dos semanas de uso real. Cierra con la v1.0.0.

### Épica: Producción ([#78](https://github.com/jesustorres38/ivan/issues/78))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F6-01 | [#79](https://github.com/jesustorres38/ivan/issues/79) | release-please y despliegue a producción al publicar una versión | Task · M | `ci` | Cada release crea tag y changelog; se revisa el ADR-004 y se decide si producción se despliega solo con cada versión |
| F6-02 | [#80](https://github.com/jesustorres38/ivan/issues/80) | Migraciones automáticas: staging al hacer merge, producción al publicar versión | Task · M | `ci` `db` | Una migración fallida detiene el despliegue |
| F6-03 | [#81](https://github.com/jesustorres38/ivan/issues/81) | Sentry en cliente y servidor | Task · S | `ci` | Un error de prueba aparece en Sentry sin datos personales |
| F6-04 | [#82](https://github.com/jesustorres38/ivan/issues/82) | Backup diario con pg_dump desde GitHub Actions | Task · S | `db` `ci` | Copia cifrada y privada; restauración probada una vez en local |
| F6-05 | [#83](https://github.com/jesustorres38/ivan/issues/83) | Política de privacidad, aviso legal y borrado de cuenta | Feature · M | `docs` `auth` | Páginas en ES y EN; el admin puede borrar una cuenta y sus datos |
| F6-06 | [#84](https://github.com/jesustorres38/ivan/issues/84) | README de portafolio | Task · M | `docs` | Capturas, diagrama de arquitectura, decisiones (ADR) y cómo ejecutarlo en local |

### Épica: Beta y lanzamiento ([#85](https://github.com/jesustorres38/ivan/issues/85))

| ID | Issue | Ticket | Tipo · Talla | Labels | Criterios de aceptación |
| --- | --- | --- | --- | --- | --- |
| F6-07 | [#86](https://github.com/jesustorres38/ivan/issues/86) | Dar de alta al entrenador real y cargar sus clientes | Task · S | `docs` | Su cuenta creada en producción; app instalada en su móvil |
| F6-08 | [#87](https://github.com/jesustorres38/ivan/issues/87) | Beta de 2 semanas con feedback en issues | Task · M | `docs` | Cada problema reportado es una issue; los bloqueantes resueltos |
| F6-09 | [#88](https://github.com/jesustorres38/ivan/issues/88) | Publicar la v1.0.0 | Task · S | `ci` | Release publicada, changelog completo y repo listo para hacerse público |

## Después de la v1.0

Ideas sin milestone, prioridad `p3` hasta revisarlas tras la beta:

- Modo sin conexión con cola de sincronización.
- Gráficas de progreso (sesiones por mes, intensidad media, tipos).
- Exportar el historial de un cliente a PDF.
- Dominio propio con recuperación de contraseña por email.
- Registro público de entrenadores.
