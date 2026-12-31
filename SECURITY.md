# Seguridad

## Avisar de una vulnerabilidad

Si encuentras un fallo de seguridad en ivanbcn, **no abras una issue pública**. Avísalo en privado desde la pestaña **Security** del repo → **Report a vulnerability** ([GitHub Private vulnerability reporting](https://docs.github.com/es/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)).

Incluye, si puedes, los pasos para reproducirlo y qué datos o cuentas se ven afectados. Responderé en cuanto pueda; es un proyecto personal sin un plazo garantizado.

Por favor, no pruebes contra <https://ivanbcn.netlify.app> con cuentas que no sean tuyas ni intentes acceder a datos de otras personas: la app tiene usuarios reales. Para probar, usa el entorno local (Supabase en Docker con datos de prueba, ver el [README](README.md)).

## Versiones con soporte

Solo la última versión publicada (la rama `production`).

## Cómo se protege

Un resumen de lo que ya hace el proyecto:

- Aislamiento entre entrenadores con Row Level Security en Postgres, probado con pgTAP en CI ([`docs/plan.md`](docs/plan.md)).
- RLS que solo deja pasar tokens de sesiones abiertas ([ADR-005](docs/adr/005-rls-solo-con-sesion-abierta.md)).
- Enlaces de invitación y recuperación de un solo uso, con caducidad y guardados como hash ([ADR-002](docs/adr/002-autenticacion-email-contrasena.md)).
- Ninguna clave en el repo: gitleaks revisa el historial en cada PR y las acciones de CI están fijadas por SHA.
- Errores en Sentry sin datos personales.
