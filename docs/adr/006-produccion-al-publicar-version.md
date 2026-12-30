# ADR-006: Producción se despliega al publicar una versión

- **Estado:** Aceptada. Sustituye al [ADR-004](004-produccion-en-cada-merge.md)
- **Fecha:** 2026-12-15

> **Nota (2026-12-30):** el [ADR-007](007-solo-produccion.md) quita staging y las deploy previews. El despliegue al publicar una versión sigue igual.

## Contexto

El [ADR-004](004-produccion-en-cada-merge.md) decidió desplegar producción en cada merge a `main` mientras no hubiera usuarios ni datos reales, y pidió revisarlo antes de la beta. Ese momento ha llegado:

- La siguiente fase da de alta al entrenador real con sus clientes (F6-07, #86). Un merge con errores llegaría directamente a sus datos.
- Las migraciones automáticas (F6-02, #80) aplicarán las de producción al publicar una versión. Si el código se despliega en cada merge, puede ir por delante del esquema.
- Netlify está en el plan Free Legacy: 300 minutos de build al mes para previews y producción. Cada merge gastaba un build de producción.

## Decisión

**Producción solo se despliega al publicar una versión**, con [release-please](https://github.com/googleapis/release-please):

1. Cada merge a `main` actualiza un PR de versión (`chore(main): release X.Y.Z`) con el `CHANGELOG.md` y la versión de `package.json`, calculada a partir de los Conventional Commits (`feat` sube la versión menor y `fix` el parche; en `0.x`, un cambio incompatible también sube la menor).
2. Al fusionar ese PR, el workflow [`release.yml`](../../.github/workflows/release.yml) crea el tag `vX.Y.Z` y la release de GitHub, y **avanza la rama `production` hasta el tag** (solo fast-forward, nunca `--force`).
3. En Netlify, la **rama de producción es `production`**, no `main`. Los merges a `main` no hacen ningún build. Las deploy previews por PR siguen igual.
4. El PR de versión no tiene deploy preview: `netlify.toml` ignora sus ramas (`release-please--…`), porque solo cambia el changelog y la versión y se actualiza con cada merge.

Volver a una versión anterior es mover `production` hacia atrás o usar _Publish deploy_ sobre un deploy anterior en Netlify.

## Alternativas consideradas

- **Seguir desplegando en cada merge (ADR-004):** más simple, pero sin barrera entre lo fusionado y los datos reales, y con el código pudiendo ir por delante de las migraciones.
- **"Stop auto publishing" en Netlify y publicar a mano:** Netlify sigue haciendo el build de cada merge (gasta los mismos minutos) y publicar depende de acordarse.
- **Hacer el build de producción en GitHub Actions y subirlo con la CLI de Netlify:** no gasta minutos de Netlify, pero obliga a duplicar las variables de producción en GitHub y a mantener el build fuera de Netlify. Se puede reconsiderar si los minutos no llegan.

## Consecuencias

- **A favor:**
  - Lo que llega a producción tiene versión, tag y changelog, y se decide al fusionar el PR de versión.
  - Los merges normales no gastan minutos de build de producción.
  - F6-02 puede aplicar las migraciones de producción en el mismo workflow, justo antes de mover `production`.
- **En contra / lo que se sacrifica:**
  - Lo fusionado ya no se ve en <https://ivanbcn.netlify.app> hasta publicar una versión. Para probarlo antes está la deploy preview del PR.
  - Configuración manual en Netlify (rama de producción `production` y sin branch deploys).
  - Los PR que abre release-please con `GITHUB_TOKEN` no lanzan CI. Si `main` exige los checks de CI para fusionar, hace falta el secreto `RELEASE_PLEASE_TOKEN`: un token _fine-grained_ con acceso solo a este repo y permisos _Contents_ y _Pull requests_ de lectura y escritura.
- **Cuándo revisarla:** si los minutos de build no llegan (pasar el build de producción a GitHub Actions) o si hay que publicar varias veces al día.
