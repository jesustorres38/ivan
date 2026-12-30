# ADR-007: Un solo entorno remoto: producción

- **Estado:** Aceptada. Completa al [ADR-006](006-produccion-al-publicar-version.md) (quita las deploy previews y staging; el despliegue al publicar versión no cambia)
- **Fecha:** 2026-12-30

## Contexto

Durante el desarrollo (hasta la v0.3.0) hubo tres entornos: local (Supabase en Docker), **staging** y producción. Staging era un segundo proyecto de Supabase Free (`ivanbcn-staging`, Fráncfort) y servía para tres cosas:

- Dar una **deploy preview de Netlify por PR**, conectada a staging, para probar cada cambio en un móvil real antes de fusionarlo.
- **Ensayar las migraciones**: se aplicaban a staging en cada merge a `main` y a producción solo al publicar una versión ([ADR-006](006-produccion-al-publicar-version.md)), así que cada migración pasaba por una base de datos alojada antes de llegar a la real.
- Probar lo que no se reproduce en local, como el límite de inicios de sesión por IP de Supabase Auth (#123).

El flujo completo está en [`desarrollo.md` → Cómo trabajábamos con staging](../desarrollo.md#cómo-trabajábamos-con-staging-hasta-v030), y los workflows tal como eran, en el commit [`8f948cb`](https://github.com/jesustorres38/ivan/tree/8f948cb78486e5490f455b823778534b439bbe59/.github/workflows) (release 0.3.0).

El proyecto ha terminado su desarrollo activo y solo se mantiene producción. Staging tenía un coste fijo: un segundo proyecto de Supabase (que el plan Free pausa si está inactivo), un GitHub Environment con sus secretos, tokens de acceso que caducan y hacen fallar el job de migraciones, variables por contexto en Netlify y minutos de build de las previews (plan Free Legacy, 300 al mes).

## Decisión

**Solo quedan local y producción:**

1. Se borra el proyecto de Supabase `ivanbcn-staging`, el GitHub Environment `staging` y su token de acceso.
2. Netlify **no construye deploy previews** (_Deploy Previews: Don't deploy_). Los PR se validan solo con CI, contra Supabase en Docker (lint, tipos, unitarios, pgTAP, build y E2E con Playwright).
3. Las migraciones se aplican **solo a producción, al publicar una versión** ([`release.yml`](../../.github/workflows/release.yml) → [`migrations.yml`](../../.github/workflows/migrations.yml)), antes de mover la rama `production`. Si fallan, producción no se despliega.

## Alternativas consideradas

- **Mantener staging:** es el flujo más seguro, pero tiene un coste de mantenimiento que no compensa sin desarrollo activo.
- **Mantener las previews apuntando a producción:** cada PR podría leer y escribir datos reales. Descartada.
- **Pausar staging en vez de borrarlo:** el plan Free acaba borrando los proyectos que llevan mucho tiempo pausados, y la configuración se puede recrear siguiendo la sección histórica.

## Consecuencias

- **A favor:**
  - Un único entorno remoto que mantener: menos secretos, menos tokens que caducan, una plaza libre en Supabase Free.
  - Los PR no gastan minutos de build de Netlify.
- **En contra / lo que se sacrifica:**
  - Una migración ya no pasa por una base alojada antes de llegar a producción: solo por CI contra Postgres local. Antes de publicar una versión con migraciones, conviene revisarlas en el PR de versión y tener una copia reciente ([`backups.md`](../backups.md)). El resumen del job muestra cuáles se aplicaron.
  - No hay URL para probar un PR en el móvil antes de fusionarlo: se prueba en local (`pnpm dev` en la red local) o tras publicar la versión.
  - Lo que solo se ve en un proyecto alojado (como #123) se comprueba directamente en producción.
- **Cuándo revisarla:** si vuelve el desarrollo activo, entran más entrenadores o se preparan migraciones delicadas. Recrear staging es seguir la sección histórica de `desarrollo.md` y devolver el job `migrations-staging` a `release.yml`.
