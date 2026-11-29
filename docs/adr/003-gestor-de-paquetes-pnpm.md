# ADR-003: Gestor de paquetes: pnpm

- **Estado:** Aceptada
- **Fecha:** 2026-11-29

## Contexto

El proyecto se inicializó con npm en F0-04, pero el gestor de paquetes no estaba decidido en el plan ni en el [ADR-001](001-stack-tecnico.md). Cambiarlo más adelante obliga a tocar el CI, Netlify y la documentación, así que conviene fijarlo antes de añadir más dependencias y antes del workflow de CI (F0-08).

## Decisión

Usar **pnpm** como único gestor de paquetes:

- Versión fijada en el campo `packageManager` de `package.json`; el lockfile es `pnpm-lock.yaml` y `package-lock.json` no se versiona.
- En CI se instala con `pnpm install --frozen-lockfile`.
- Los scripts se ejecutan con `pnpm <script>` y las herramientas puntuales con `pnpm dlx`.

## Alternativas consideradas

- **npm:** viene con Node y no requiere instalación, pero su `node_modules` plano permite importar dependencias no declaradas (dependencias fantasma) y ejecuta por defecto los scripts de instalación de todos los paquetes.
- **Yarn:** sin ventajas claras sobre pnpm para este proyecto y menos extendido en proyectos nuevos.
- **Bun:** muy rápido, pero añade otro runtime al proyecto y no está en el resto del stack.

## Consecuencias

**A favor**

- `node_modules` estricto: solo se puede importar lo que está en `package.json`, y los errores aparecen en local y no en producción.
- No ejecuta por defecto los scripts de instalación de las dependencias, lo que reduce el riesgo de paquetes maliciosos.
- Instalaciones más rápidas y menos disco gracias al almacén compartido.

**En contra / lo que se sacrifica**

- Hay que instalar pnpm aparte (no viene con Node).
- Algunas guías y comandos de la documentación de terceros usan npm y hay que traducirlos (`npx` → `pnpm dlx`, `npm install x` → `pnpm add x`).
- Si un paquete necesita su script de instalación, hay que aprobarlo de forma explícita.

**Cuándo revisarla**

- Si Netlify o GitHub Actions dejan de soportar la versión fijada de pnpm, o si un paquete clave no funciona con su `node_modules` estricto.
