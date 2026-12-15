# ADR-004: Despliegue a producción en cada merge a `main`

- **Estado:** Sustituida por [ADR-006](006-produccion-al-publicar-version.md)
- **Fecha:** 2026-12-02

## Contexto

El [ADR-001](001-stack-tecnico.md) decidió desplegar producción solo al publicar una versión con release-please, porque se suponía que Netlify Free da 300 créditos al mes y cada despliegue a producción gasta 15.

Al conectar Netlify (F0-09, #12) resultó que la cuenta está en el plan **Free Legacy**, que no usa créditos: da 300 minutos de build al mes (se reinician el día 1), 100 GB de ancho de banda y un build simultáneo. Un despliegue a producción no tiene un coste fijo; solo gasta los minutos que dura el build, igual que una preview. Pasar a un plan de créditos es irreversible.

Netlify ya está conectado al repo: cada PR tiene su deploy preview y cada merge a `main` se publica en <https://ivanbcn.netlify.app>.

## Decisión

Mientras no haya usuarios ni datos reales, **cada merge a `main` se despliega a producción** de forma automática. Las deploy previews por PR se mantienen.

release-please (F6-01) seguirá generando versiones, tags y changelog, pero en esta fase no controla cuándo se despliega producción.

## Alternativas consideradas

- **Desplegar solo al publicar una versión** (lo previsto en el ADR-001): protege mejor producción, pero su motivo era el coste en créditos, que no aplica a este plan. Por ahora añade pasos sin un beneficio claro.
- **Bloquear la publicación automática en Netlify** ("Stop auto publishing") y publicar a mano: Netlify sigue haciendo el build de cada merge, así que gasta los mismos minutos y además obliga a publicar a mano.
- **Cambiarse a un plan de créditos:** irreversible y sin ventaja para el MVP.

## Consecuencias

- **A favor:** flujo simple; lo fusionado se puede probar enseguida en la URL real y en el móvil; nada que configurar ni publicar a mano.
- **En contra / lo que se sacrifica:**
  - Cada merge gasta minutos de build, además de las previews. Con 300 minutos al mes hay que vigilar el consumo en Netlify (_Usage_).
  - Un merge con errores llega a producción. CI (lint, tipos, tests y build) y la preview lo mitigan.
  - Cuando haya Supabase de producción (F0-10) y migraciones automáticas (F6-02), el código no puede adelantarse al esquema: si producción se despliega en cada merge, las migraciones de producción también tienen que aplicarse en cada merge, o hay que volver al despliegue por versiones.
- **Cuándo revisarla:**
  - Antes de la beta (fase 6) o de que el entrenador meta datos reales: decidir entonces si producción vuelve a desplegarse por versiones (F6-01, #79).
  - Si el consumo se acerca a los 300 minutos de build al mes.
  - Si cambia el plan de Netlify o no permite uso comercial.
