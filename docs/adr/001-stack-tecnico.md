# ADR-001: Stack técnico

- **Estado:** Aceptada. El despliegue a producción lo sustituye el [ADR-004](004-produccion-en-cada-merge.md)
- **Fecha:** 2026-11-28

## Contexto

ivanbcn es una PWA para que un entrenador personal de boxeo registre sesiones y notas de sus clientes desde el móvil en menos de 30 segundos, y para que cada cliente consulte su historial en solo lectura. Las restricciones que condicionan el stack son:

- **0 € en el MVP:** todo tiene que caber en planes gratuitos.
- **Multi-entrenador desde el inicio:** los datos de cada entrenador deben estar aislados sin depender solo del código de la aplicación.
- **Móvil primero:** instalable en el iPhone, rápido, accesible y en español e inglés.
- **Un solo desarrollador:** poca infraestructura que mantener, sin un backend separado.
- **Portafolio:** tecnologías demandadas y un ciclo completo visible (tests, CI/CD, observabilidad).
- **RGPD:** los datos de los clientes deben alojarse en la UE.

## Decisión

| Capa | Elección |
| --- | --- |
| Lenguaje | TypeScript en modo estricto |
| Framework | Next.js con App Router, Server Components y Server Actions |
| UI | Tailwind CSS + shadcn/ui, iconos Lucide; tokens del design system de Figma |
| Formularios | React Hook Form + Zod, con los mismos esquemas en cliente y servidor |
| Datos y auth | Supabase (Postgres, Auth, Row Level Security) en la región UE (Fráncfort), migraciones con la CLI |
| Idiomas | next-intl con rutas `/es` y `/en` |
| PWA | Manifest + service worker con Serwist |
| Tests | Vitest + Testing Library, Playwright (viewport móvil) + axe, pgTAP para las políticas RLS |
| Calidad | ESLint, Prettier, Husky + lint-staged, commitlint (Conventional Commits) |
| CI/CD | GitHub Actions; Netlify Free con deploy previews por PR y producción solo al publicar una versión con release-please |
| Errores | Sentry (plan gratuito) |

## Alternativas consideradas

- **Vercel en lugar de Netlify:** integración más directa con Next.js, pero su plan Hobby no permite uso comercial, y ivanbcn es un producto real para un entrenador. Netlify Free sí lo permite.
- **Backend propio (Node/Express o similar) + Postgres gestionado:** más control, pero obliga a escribir y mantener autenticación, autorización y una API aparte. Supabase cubre auth y aislamiento por filas sin un servidor adicional.
- **Firebase:** plan gratuito generoso, pero es NoSQL y sus reglas de seguridad encajan peor con un modelo relacional (entrenador → clientes → sesiones → notas) que Postgres con RLS.
- **App nativa o React Native:** mejor integración con el sistema, pero requiere tiendas de aplicaciones, más coste y más tiempo. Una PWA instalable es suficiente para el MVP.
- **Vite + React (SPA):** más sencillo, pero sin renderizado en servidor ni Server Actions; haría falta exponer más lógica al cliente o construir una API.

## Consecuencias

**A favor**

- Un único repo y un único lenguaje para front, servidor y tipos de la base de datos (tipos generados por Supabase).
- El aislamiento entre entrenadores se garantiza en Postgres con RLS y se prueba con pgTAP en CI, no solo en el código de la app.
- Coste 0 € y stack muy demandado, útil para el portafolio.
- Validación única con Zod en cliente y servidor.

**En contra / lo que se sacrifica**

- **Dependencia de Supabase:** auth y RLS son específicos de la plataforma; migrar costaría trabajo (Postgres en sí es portable).
- **Límites de los planes gratuitos:** Supabase Free pausa proyectos tras 7 días sin actividad y no permite descargar copias de seguridad, por lo que se añade un backup diario con `pg_dump` desde GitHub Actions. Netlify Free da 300 créditos/mes y cada deploy a producción gasta 15, por eso producción se despliega solo al publicar una versión (supuesto corregido en el [ADR-004](004-produccion-en-cada-merge.md): la cuenta usa minutos de build, no créditos).
- **Complejidad de Next.js App Router:** la separación entre Server y Client Components y la caché añaden curva de aprendizaje.
- **PWA en iPhone:** iOS tiene peculiaridades (instalación, almacenamiento); hay que probar pronto en un dispositivo real.

**Cuándo revisarla**

- Si los límites gratuitos de Supabase o Netlify se quedan cortos y hay que pagar: comparar entonces con otras opciones de hosting.
- Si el modo sin conexión (previsto para después de la v1.0) exige una arquitectura de datos local que Supabase no cubra bien.
