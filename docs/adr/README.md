# Architecture Decision Records (ADR)

Cada decisión técnica importante queda registrada aquí: qué se decidió, por qué y qué consecuencias tiene. Las decisiones no se editan una vez aceptadas; si cambian, se escribe un ADR nuevo que **sustituye** al anterior y se actualiza el estado del antiguo.

| ADR | Título | Estado |
| --- | --- | --- |
| [001](001-stack-tecnico.md) | Stack técnico | Aceptada |
| [002](002-autenticacion-email-contrasena.md) | Autenticación con email y contraseña, sin emails | Aceptada |
| [003](003-gestor-de-paquetes-pnpm.md) | Gestor de paquetes: pnpm | Aceptada |
| [004](004-produccion-en-cada-merge.md) | Despliegue a producción en cada merge a `main` | Sustituida por ADR-006 |
| [005](005-rls-solo-con-sesion-abierta.md) | RLS solo con la sesión abierta | Aceptada |
| [006](006-produccion-al-publicar-version.md) | Producción se despliega al publicar una versión | Aceptada |
| [007](007-solo-produccion.md) | Un solo entorno remoto: producción | Aceptada |
| [008](008-copia-manual-mensual.md) | Copia manual mensual en vez de backup en Actions | Aceptada |

## Cómo añadir uno

1. Copia [`plantilla.md`](plantilla.md) como `NNN-titulo-corto.md` con el siguiente número.
2. Rellénalo en un PR propio (rama `docs/<issue>-adr-...`) y añádelo a la tabla.
3. Si sustituye a otro, cambia el estado del antiguo a `Sustituida por ADR-NNN`.
